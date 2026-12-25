<section>
    <h2>{{ $detail ? 'Edit group' : 'Create group' }}</h2>
    <form wire:submit="saveGroup">
        <div class="group-grid">
            <label>Group name<input wire:model="settings.name" required maxlength="80"></label>
            <label>Category<select wire:model="settings.category">
                <option value="Other">Other</option>
                @foreach ($categories as $categoryName) @if ($categoryName !== 'Other') <option>{{ $categoryName }}</option> @endif @endforeach
            </select></label>
            <label>Privacy<select wire:model.live="settings.privacy"><option>Private</option><option>Invite Only</option></select></label>
            <label>Savings goal (₱)<input type="number" min="1" wire:model="settings.goal" placeholder="Optional"></label>
            <label>Member limit<input type="number" min="2" wire:model="settings.member_limit" placeholder="Unlimited"></label>
            <label>Group picture<input type="file" wire:model="picture" accept="image/png,image/jpeg,image/webp"><small>PNG, JPEG or WebP up to 1 MB</small></label>
        </div>
        @if ($picture instanceof \Livewire\Features\SupportFileUploads\TemporaryUploadedFile && in_array($picture->getMimeType(), ['image/png','image/jpeg','image/webp'], true) && $picture->isPreviewable())
            <img class="group-photo" src="{{ $picture->temporaryUrl() }}" alt="Group picture preview">
        @elseif ($detail?->picture && !$removePicture)
            <img class="group-photo" src="{{ $detail->picture }}" alt="Current group picture">
        @endif
        @if ($detail?->picture)<label class="flex"><input type="checkbox" wire:model.live="removePicture"> Remove picture</label>@endif
        @if (!$detail && ($settings['privacy'] ?? 'Private') === 'Private')
            <label class="flex"><input type="checkbox" wire:model="allowCode"> Generate an invitation code</label>
        @endif
        <label>Description<input wire:model="settings.description" maxlength="500"></label>
        <button class="primary" wire:loading.attr="disabled">{{ $detail ? 'Save changes' : 'Create group' }}</button>
        <button type="button" wire:click="show('groups')">Cancel</button>
    </form>
</section>
