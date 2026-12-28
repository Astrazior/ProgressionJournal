using System.Globalization;
using System.IO.Compression;
using System.Security.Cryptography;
using Mono.Cecil;

if (args.Length is < 1 or > 3)
{
    Console.Error.WriteLine("Usage: DllIndex <mod.tmod|assembly.dll> [method-token [IL_offset]]");
    return 1;
}

try
{
    var bytes = ReadAssembly(args[0]);
    using var stream = new MemoryStream(bytes, writable: false);
    using var module = ModuleDefinition.ReadModule(stream);
    if (args.Length > 1)
    {
        PrintMethod(module, args[1], args.ElementAtOrDefault(2));
        return 0;
    }

    var directory = Directory.CreateDirectory(".profile-check/dll-index");
    var hash = Convert.ToHexString(SHA256.HashData(bytes));
    var path = Path.Combine(directory.FullName, $"{Path.GetFileNameWithoutExtension(args[0])}-{hash}.tsv");
    if (!File.Exists(path))
    {
        var temporary = Path.Combine(directory.FullName, Path.GetRandomFileName());
        try
        {
            using (var output = File.CreateText(temporary))
            {
                WriteIndex(module, output);
            }

            File.Move(temporary, path, overwrite: true);
        }
        finally
        {
            File.Delete(temporary);
        }
    }

    Console.WriteLine(path);
    return 0;
}
catch (Exception exception)
{
    Console.Error.WriteLine($"Cannot inspect {args[0]}: {exception.Message}");
    return 1;
}

static void WriteIndex(ModuleDefinition module, StreamWriter output)
{
    var references = new Dictionary<string, List<int>>(StringComparer.Ordinal);
    foreach (var method in module.GetTypes().SelectMany(type => type.Methods))
    {
        if (method.Body is not { } body)
        {
            continue;
        }

        var caller = $"{method.DeclaringType.FullName}::{method.Name}\t{method.MetadataToken.ToInt32():X8}";
        references.Clear();
        foreach (var instruction in body.Instructions)
        {
            if (instruction.Operand is not MemberReference member)
            {
                continue;
            }

            var target = member switch
            {
                GenericInstanceMethod generic =>
                    $"{ShortType(generic.DeclaringType)}::{generic.Name}<{string.Join(",", generic.GenericArguments.Select(ShortType))}>",
                TypeReference reference => ShortType(reference),
                _ => $"{ShortType(member.DeclaringType)}::{member.Name}"
            };

            // A single loot method can use the same item on both success and failure.
            if (!references.TryGetValue(target, out var offsets))
            {
                offsets = [];
                references.Add(target, offsets);
            }

            offsets.Add(instruction.Offset);
        }

        // Release Cecil's cached instructions after each method. This module is never saved.
        method.Body = null;
        foreach (var (target, offsets) in references)
        {
            output.WriteLine($"{target}\t{caller}\t{string.Join(" ", offsets.Select(offset => $"IL_{offset:x4}"))}");
        }
    }
}

static string ShortType(TypeReference type) => type switch
{
    GenericInstanceType generic => $"{generic.Name}<{string.Join(",", generic.GenericArguments.Select(ShortType))}>",
    TypeSpecification spec => ShortType(spec.ElementType),
    _ => type.Name
};

static void PrintMethod(ModuleDefinition module, string token, string? offset)
{
    if (module.LookupToken(int.Parse(token, NumberStyles.HexNumber)) is not MethodDefinition { HasBody: true } method)
    {
        throw new ArgumentException("Expected a method token from this assembly's index.");
    }

    Console.WriteLine(method.FullName);
    var instructions = method.Body.Instructions;
    var start = 0;
    var end = instructions.Count;
    if (offset is not null)
    {
        var position = int.Parse(offset.Replace("IL_", ""), NumberStyles.HexNumber);
        var match = instructions.FirstOrDefault(instruction => instruction.Offset == position);
        if (match is null)
        {
            throw new ArgumentException($"Unknown instruction offset {offset} in this method.");
        }

        var center = instructions.IndexOf(match);
        start = Math.Max(0, center - 8);
        end = Math.Min(instructions.Count, center + 9);
    }

    for (var i = start; i < end; i++)
    {
        Console.WriteLine(instructions[i]);
    }
}

// Read just the main DLL from the modern tModLoader file table. Never load mod code.
static byte[] ReadAssembly(string path)
{
    if (Path.GetExtension(path).Equals(".dll", StringComparison.OrdinalIgnoreCase))
    {
        return File.ReadAllBytes(path);
    }

    using var file = File.OpenRead(path);
    using var reader = new BinaryReader(file);
    if (!reader.ReadBytes(4).AsSpan().SequenceEqual("TMOD"u8) || Version.Parse(reader.ReadString()) < new Version(0, 11))
    {
        throw new InvalidDataException("Expected a modern .tmod or a managed .dll.");
    }

    file.Position += 20 + 256; // Package hash and signature.
    if (reader.ReadInt32() != file.Length - file.Position)
    {
        throw new InvalidDataException("Invalid package length.");
    }

    var name = reader.ReadString();
    var assembly = $"{name}.dll";
    Console.Error.WriteLine($"{name} {reader.ReadString()}");
    var count = reader.ReadInt32();
    long offset = 0;
    (long Offset, int Size, int Stored)? entry = null;
    for (var i = 0; i < count; i++)
    {
        var key = reader.ReadString();
        var size = reader.ReadInt32();
        var stored = reader.ReadInt32();
        if (size < 0 || stored < 0)
        {
            throw new InvalidDataException("Negative entry size.");
        }

        if (key == assembly)
        {
            entry = (offset, size, stored);
        }

        offset += stored;
    }

    if (entry is not { } dll || offset != file.Length - file.Position)
    {
        throw new InvalidDataException($"Missing {name}.dll or invalid file table.");
    }

    file.Position += dll.Offset;
    var data = new byte[dll.Size];
    if (dll.Size == dll.Stored)
    {
        file.ReadExactly(data);
        return data;
    }

    using var compressed = new MemoryStream(reader.ReadBytes(dll.Stored));
    using var inflater = new DeflateStream(compressed, CompressionMode.Decompress);
    inflater.ReadExactly(data);
    return data;
}
