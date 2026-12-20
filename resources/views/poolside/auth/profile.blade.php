<main class="ps-profile" id="fi-main-content">
    <link rel="stylesheet" href="{{ asset('css/poolside-profile.css').'?v='.filemtime(public_path('css/poolside-profile.css')) }}">
    <div class="profile-wrap">
        <a class="profile-back" href="{{ url('/poolside/dashboard') }}">
            <x-filament::icon icon="heroicon-m-arrow-left" /> Back to dashboard
        </a>
        <header class="profile-banner">
            @include('poolside.shared.initials')
            <div>
                <h1>My profile</h1>
                <p>{{ auth()->user()->name }}</p>
            </div>
            <svg viewBox="0 0 240 150" aria-hidden="true" fill="none" stroke="currentColor">
                @foreach (range(0, 6) as $i)
                    <circle cx="184" cy="158" r="{{ 62 + 17 * $i }}"/>
                @endforeach
                <path d="M158 30q2 18 19 20-17 2-19 20-2-18-19-20 17-2 19-20M107 79q2 10 11 12-9 2-11 12-2-10-11-12 9-2 11-12" fill="#d4fa87"/>
            </svg>
        </header>
        {{ $this->content }}
    </div>
    <x-filament-actions::modals />
</main>
