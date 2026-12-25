<div class="photo-controls">
    <span>JPG, PNG or WebP, up to 2 MB.</span>
    <button type="button" @click="$el.closest('.photo-upload').querySelector('input[type=file]').click()">Replace</button>
    <button type="button" @click="$el.closest('.photo-upload').querySelector('[data-filepond-item-state=processing-complete] .filepond--action-revert-item, [data-filepond-item-state=idle] .filepond--action-remove-item')?.click()">Remove</button>
</div>
