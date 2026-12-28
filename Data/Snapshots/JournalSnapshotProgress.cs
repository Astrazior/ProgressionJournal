using System.Diagnostics;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Terraria;
using Terraria.GameContent;

namespace ProgressionJournal.Data.Snapshots;

// Export runs synchronously on the game thread with temporary world state.
// Only pump window events and present the progress screen, never run a game tick.
internal sealed class JournalSnapshotProgress : IDisposable
{
    [ThreadStatic]
    private static JournalSnapshotProgress? _current;

    private readonly Stopwatch _timer = Stopwatch.StartNew();
    private readonly string _modName;
    private readonly JournalSnapshotProgress? _previous;
    private string _phase = string.Empty;
    private long _nextFrame;
    private long _nextLog;
    private SpriteBatch? _batch;
    private bool _displayDisabled;

    public JournalSnapshotProgress(string modName)
    {
        _modName = modName;
        _previous = _current;
        _current = this;
    }

    public static void Report(string phase, int completed = 0, int total = 0)
    {
        _current?.Update(phase, completed, total);
    }

    public void Dispose()
    {
        _current = _previous;
        _batch?.Dispose();
    }

    private void Update(string phase, int completed, int total)
    {
        var now = _timer.ElapsedMilliseconds;
        var changed = phase != _phase;
        if (!changed && now < _nextFrame && completed != total)
        {
            return;
        }

        _phase = phase;
        _nextFrame = now + 500;
        var status = total > 0
            ? $"{phase}   {100L * completed / total}%   ({completed}/{total})"
            : phase;
        var title = $@"Progression Journal   /   {_modName}   /   {_timer.Elapsed:hh\:mm\:ss}";
        if (changed || now >= _nextLog || completed == total)
        {
            ProgressionJournal.Instance?.Logger.Info($"{title}   {status}");
            _nextLog = now + 15000;
        }

        if (Main.dedServ || _displayDisabled)
        {
            return;
        }

        try
        {
            SDL2.SDL.SDL_PumpEvents();
            var device = Main.instance.GraphicsDevice;
            if (device.GetRenderTargets().Length != 0)
            {
                return;
            }

            _batch ??= new SpriteBatch(device);
            var center = new Vector2(device.Viewport.Width / 2f, device.Viewport.Height / 2f);
            device.Clear(JournalUiTheme.ExportBackground);
            _batch.Begin();
            Utils.DrawBorderString(_batch, title, center - new Vector2(0, 48), JournalUiTheme.ExportTitle, 1f, 0.5f);
            Utils.DrawBorderString(_batch, status, center, JournalUiTheme.ExportStatus, 1f, 0.5f);
            if (total > 0)
            {
                var width = Math.Min(520, device.Viewport.Width * 2 / 3);
                var bar = new Rectangle((int)center.X - width / 2, (int)center.Y + 46, width, 8);
                _batch.Draw(TextureAssets.MagicPixel.Value, bar, JournalUiTheme.ExportTrack);
                bar.Width = (int)((long)width * completed / total);
                _batch.Draw(TextureAssets.MagicPixel.Value, bar, JournalUiTheme.ExportProgress);
            }

            _batch.End();
            device.Present();
        }
        catch (Exception exception)
        {
            _displayDisabled = true;
            ProgressionJournal.Instance?.Logger.Debug(
                "Could not draw snapshot progress. Continuing with log updates.", exception);
        }
    }
}
