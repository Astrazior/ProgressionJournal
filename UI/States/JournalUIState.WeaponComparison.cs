using Microsoft.Xna.Framework.Graphics;
using ReLogic.Content;
using Terraria;
using Terraria.Localization;
using Terraria.ModLoader;
using static ProgressionJournal.Data.Repositories.JournalRepository;

namespace ProgressionJournal.UI.States;

public sealed partial class JournalUiState
{
    private static readonly Dictionary<string, Asset<Texture2D>> ComparisonModIcons = new();
    private JournalWeaponComparisonPanel _comparisonPanel = null!;
    private readonly Item?[] _comparedWeapons = new Item?[2];
    private int _comparisonPickerIndex;
    private Item[]? _comparisonInventory;
    private bool _allComparisonWeapons;
    private ComparisonQuery? _lastComparisonQuery;

    private readonly record struct ComparisonQuery(
        bool AllWeapons, BuildPickerTab Tab, string? ModName, BuildPickerDamageFilter DamageFilter,
        BuildPickerPowerSort Sort, string Search, int Columns);

    private bool ComparisonOpen => _comparisonPanel.Parent is not null;
    private bool PickingComparisonWeapon => _comparisonInventory is not null;
    private BuildPickerTab DefaultPickerTab => PickingComparisonWeapon ? BuildPickerTab.All : BuildPickerTab.Vanilla;
    private IReadOnlyList<Item> PickerWeapons => _allComparisonWeapons ? ComparisonWeapons : _comparisonInventory!;

    internal static void PrepareComparisonIcons()
    {
        ComparisonModIcons.Clear();
        foreach (var weapon in ComparisonWeapons)
        {
            Main.instance.LoadItem(weapon.type);
        }

        foreach (var mod in ComparisonWeapons.Select(static weapon => weapon.ModItem?.Mod).OfType<Mod>().Distinct())
        {
            if (mod.RequestAssetIfExists<Texture2D>("icon", out var icon) || mod.RequestAssetIfExists("Icon", out icon))
            {
                ComparisonModIcons[mod.DisplayNameClean] = icon;
            }
        }
    }

    internal static void ClearComparisonIcons() => ComparisonModIcons.Clear();

    private void InitializeWeaponComparison()
    {
        _comparisonPanel = new JournalWeaponComparisonPanel(OpenComparisonPicker, RemoveComparedWeapon, CloseComparison);
        _entryList.OnRightClick += (evt, _) =>
        {
            var freeIndex = Array.IndexOf(_comparedWeapons, null);
            if (freeIndex < 0 || evt.Target is not JournalEntrySlot slot || slot.GetHoveredWeapon() is not { } weapon)
            {
                return;
            }

            _comparedWeapons[freeIndex] = weapon;
            RefreshComparedWeapons();
        };
    }

    private void RemoveComparedWeapon(int index)
    {
        _comparedWeapons[index] = null;
        RefreshComparedWeapons();
    }

    private void RefreshComparedWeapons()
    {
        ShowComparisonPanel();
        _comparisonPanel.Recalculate();
    }

    private void ShowComparisonPanel()
    {
        _sourcePanel.Remove();
        _comparisonPanel.Left = _sourcePanel.Left;
        _comparisonPanel.Top = _sourcePanel.Top;
        _comparisonPanel.Width = _sourcePanel.Width;
        _comparisonPanel.Height = _sourcePanel.Height;
        if (_comparisonPanel.Parent is null)
        {
            _contentPanel.Append(_comparisonPanel);
        }

        if (!PickingComparisonWeapon)
        {
            JournalItemTooltip.ComparisonFull = Array.IndexOf(_comparedWeapons, null) < 0;
            _comparisonPanel.ShowWeapons(_comparedWeapons[0], _comparedWeapons[1]);
        }
    }

    private void ShowItemSources(int itemId)
    {
        ResetComparison();
        JournalSystem.SelectItem(itemId);
    }

    private void CloseComparison()
    {
        ResetComparison();
        JournalSystem.RefreshView();
    }

    private void ResetComparison()
    {
        if (!ComparisonOpen)
        {
            return;
        }

        if (PickingComparisonWeapon)
        {
            EndComparisonPicker();
        }

        _comparisonPanel.ClearWeapons();
        _comparisonPanel.Remove();
        JournalItemTooltip.ComparisonFull = false;
        Array.Clear(_comparedWeapons);
        _allComparisonWeapons = false;
    }

    public override void OnDeactivate()
    {
        JournalItemTooltip.Clear();
        ResetComparison();
        base.OnDeactivate();
    }

    private void OpenComparisonPicker(int index)
    {
        _comparisonPickerIndex = index;
        // The first 50 slots are the hotbar and backpack. Keep distinct copies and their prefixes.
        _comparisonInventory = Main.LocalPlayer.inventory.Take(50)
            .Where(IsComparisonWeapon)
            .Select(static item => item.Clone())
            .ToArray();
        JournalSystem.RefreshView();
    }

    private void CloseItemPicker()
    {
        if (!PickingComparisonWeapon)
        {
            JournalSystem.CloseBuildSlotPicker();
            return;
        }

        EndComparisonPicker();
        JournalSystem.RefreshView();
    }

    private void EndComparisonPicker()
    {
        _comparisonInventory = null;
        _lastComparisonQuery = null;
        _buildPickerList.Clear();
        _buildPickerList.ManualSortMethod = null;
        HideBuildPickerOverlay();
    }

    private void ToggleItemMode()
    {
        if (!PickingComparisonWeapon)
        {
            JournalSystem.ToggleBuildAllItems();
            return;
        }

        _allComparisonWeapons = !_allComparisonWeapons;
        _activeBuildPickerTab = DefaultPickerTab;
        _selectedBuildPickerModName = null;
        HideBuildPickerMenus();
        JournalSystem.RefreshView();
    }

    private void RefreshItemModeToggle()
    {
        if (PickingComparisonWeapon)
        {
            _buildPickerAllItemsButton.SetAllItemsEnabled(_allComparisonWeapons);
            _buildPickerAllItemsButton.SetHoverText(Language.GetTextValue(_allComparisonWeapons
                ? "Mods.ProgressionJournal.UI.ComparisonInventory"
                : "Mods.ProgressionJournal.UI.ComparisonAll"));
            return;
        }

        _buildPickerAllItemsButton.SetAllItemsEnabled(JournalSystem.BuildAllItemsEnabled);
        _buildPickerAllItemsButton.SetHoverText(Language.GetTextValue(JournalSystem.BuildAllItemsEnabled
            ? "Mods.ProgressionJournal.UI.BuildProgressionItemsTooltip"
            : "Mods.ProgressionJournal.UI.BuildAllItemsTooltip"));
    }

    private JournalBuildCandidateGroup[] GetPickerModGroups(string profileId, string classId, string slotKey)
    {
        if (!PickingComparisonWeapon)
        {
            return GetModBuildCandidateGroups(profileId, classId, slotKey,
                JournalSystem.SelectedStageId, JournalSystem.BuildAllItemsEnabled).ToArray();
        }

        return PickerWeapons
            .Where(static item => item.ModItem is not null)
            .GroupBy(static item => item.ModItem!.Mod.DisplayNameClean)
            .OrderBy(static group => group.Key, StringComparer.CurrentCultureIgnoreCase)
            .Select(static group => new JournalBuildCandidateGroup(group.Key, [], group.First().type))
            .ToArray();
    }

    private void WrapComparisonFilters()
    {
        if (_buildPickerFilterMenuPanel.Height.Pixels <= _buildPickerPanel.Height.Pixels - JournalUiMetrics.BuildPickerMenuTop)
        {
            return;
        }

        var index = 0;
        foreach (var button in _buildPickerFilterMenuPanel.Children)
        {
            PositionBuildPickerMenuButton(button, index++);
        }

        ApplyBuildPickerIconMenuLayout(_buildPickerFilterMenuPanel, index, alignRight: false);
    }

    private void PopulateComparisonWeapons(float panelWidth)
    {
        var search = _appliedBuildPickerSearchText.Trim();
        var query = new ComparisonQuery(_allComparisonWeapons, _activeBuildPickerTab, _selectedBuildPickerModName,
            _buildPickerDamageFilter, _buildPickerPowerSort, search, GetBuildPickerSlotsPerRow(panelWidth));
        if (query == _lastComparisonQuery)
        {
            return;
        }

        _lastComparisonQuery = query;
        // UIList's default sort can reorder equal rows after the weapons have been sorted.
        _buildPickerList.ManualSortMethod = static _ => { };
        _buildPickerList.Clear();
        _buildPickerList.JumpTo(0f);
        var items = PickerWeapons
            .Where(item => _activeBuildPickerTab switch
            {
                BuildPickerTab.Vanilla => item.ModItem is null,
                BuildPickerTab.Mods => item.ModItem is not null && (_selectedBuildPickerModName is null
                    || item.ModItem.Mod.DisplayNameClean == _selectedBuildPickerModName),
                _ => true
            })
            .Where(item => _buildPickerDamageFilter == BuildPickerDamageFilter.None
                || GetBuildPickerDamageFilter(item) == _buildPickerDamageFilter)
            .Where(item => search.Length == 0 || item.HoverName.Contains(search, StringComparison.CurrentCultureIgnoreCase));
        items = _buildPickerPowerSort switch
        {
            BuildPickerPowerSort.Ascending => items.OrderBy(static item => item.damage),
            BuildPickerPowerSort.Descending => items.OrderByDescending(static item => item.damage),
            _ => items
        };

        var rows = items.Chunk(query.Columns)
            .Select(row => CreatePickerRow(row, item => new JournalBuildCandidateSlot(
                item, false, false, () =>
                {
                    _comparedWeapons[_comparisonPickerIndex] ??= item.Clone();
                    CloseItemPicker();
                })))
            .ToArray();
        if (rows.Length == 0)
        {
            _buildPickerList.Add(CreateSourceNotice(Language.GetTextValue(
                !_allComparisonWeapons && PickerWeapons.Count == 0
                    ? "Mods.ProgressionJournal.UI.ComparisonEmpty"
                    : "Mods.ProgressionJournal.UI.BuildPickerSearchEmpty")));
            return;
        }

        _buildPickerList.AddRange(rows);
    }
}
