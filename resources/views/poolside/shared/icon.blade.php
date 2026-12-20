@php
    $paths = [
        'dashboard' => 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
        'analysis' => 'M4 20V10m8 10V4m8 16v-7',
        'history' => 'M3 11a9 9 0 1 1 2 7M3 4v7h6m3-4v6l4 2',
        'borrowing' => 'M3 7h18l-4-4M21 17H3l4 4',
        'groups' => 'M12 3l10 5-10 5L2 8zM2 13l10 5 10-5M2 18l10 5 10-5',
        'friends' => 'M9 12a4 4 0 1 0 0-8 4 4 0 1 0 0 8M2 21a7 7 0 0 1 14 0m3-14v6m-3-3h6',
        'users' => 'M12 12a5 5 0 1 0 0-10 5 5 0 1 0 0 10M3 22a9 9 0 0 1 18 0',
        'activity-log' => 'M2 12h5l3-8 4 16 3-8h5',
    ];
@endphp
<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
    <path d="{{ $paths[$icon] }}"/>
</svg>
