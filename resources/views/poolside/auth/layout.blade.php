<x-filament-panels::layout.base :livewire="$livewire">
    <link rel="stylesheet" href="{{ asset('css/poolside-auth.css') }}?v={{ filemtime(public_path('css/poolside-auth.css')) }}">
    <div class="ps-auth">
        <aside class="ps-story">
            <div class="ps-brand">
                <img src="{{ asset('poolside-logo.png') }}" alt="Poolside" width="180" style="display: block; max-width: 100%; height: auto; background: white; border-radius: 10px">
            </div>
            <div class="ps-pitch">
                <h2>Save together.<br><span>Grow together.</span></h2>
                <p>One shared space for your group’s savings, contributions, and loans.</p>
            </div>
            @include('poolside.auth.illustration')
            <ul class="ps-benefits">
                @foreach (['Pool savings', 'Track spending', 'Manage loans'] as $benefit)
                    <li>{{ $benefit }}</li>
                @endforeach
            </ul>
        </aside>
        <main class="ps-form" id="fi-main-content">
            <button class="ps-theme" type="button" aria-label="Toggle dark mode" title="Toggle dark mode">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path class="moon" d="M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z"/>
                    <g class="sun"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></g>
                </svg>
            </button>
            <div class="ps-fields">{{ $slot }}</div>
        </main>
    </div>
    <script src="{{ asset('poolside-auth.js') }}" defer></script>
</x-filament-panels::layout.base>
