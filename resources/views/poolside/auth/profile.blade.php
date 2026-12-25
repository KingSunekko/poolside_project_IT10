<div class="ps-profile" x-data="{
    tab: location.hash === '#settings' ? 'preferences' : 'personal',
    dirty: false,
    compact: localStorage.getItem('poolside:compact') === 'true',
    privacyKey: 'poolside:private:{{ auth()->id() }}',
    masked: false,
    theme: localStorage.getItem('filament:theme:mode') || 'system',
    setPrivacy(value) {
        this.masked = value
        localStorage.setItem(this.privacyKey, value)
    },
    setCompact(value) {
        this.compact = value
        localStorage.setItem('poolside:compact', value)
    }
}" x-init="masked = localStorage.getItem(privacyKey) === 'true'"
    :class="{ collapsed: compact, editing: dirty }" :data-tab="tab"
    @profile-saved.window="dirty = false"
    @beforeunload.window="if (dirty) { $event.preventDefault(); $event.returnValue = true }"
    @invalid.capture="if ($event.target.closest('.security-panel')) tab = 'security'; else tab = 'personal'">
    <link rel="stylesheet" href="{{ asset('css/poolside-profile.css').'?v='.filemtime(public_path('css/poolside-profile.css')) }}">
    @include('poolside.shared.sidebar', ['page' => 'profile'])
    <main id="fi-main-content">
    <div class="profile-wrap">
        <header class="profile-toolbar">
            <button type="button" aria-label="Toggle navigation" aria-controls="sidebar" :aria-expanded="!compact" @click="setCompact(!compact)"><x-filament::icon icon="heroicon-o-bars-3" /></button>
            <a class="profile-back" href="{{ url('/poolside/dashboard') }}">Back to dashboard</a>
            <details @click.outside="$el.open = false" @keydown.escape="$el.open = false">
                <summary aria-label="Notifications"><x-filament::icon icon="heroicon-o-bell" /></summary>
                <div><a href="/poolside/groups?panel=invitations">Group invitations</a><a href="/poolside/friends?friendTab=incoming">Friend requests</a><a href="/poolside/borrowing">Loan requests</a></div>
            </details>
            <details @click.outside="$el.open = false" @keydown.escape="$el.open = false">
                <summary aria-label="Account menu">@include('poolside.shared.initials')</summary>
                <div><button @click="tab = 'preferences'; $el.closest('details').open = false">Preferences</button>
                <form method="post" action="{{ route('filament.poolside.auth.logout') }}">@csrf<button>Sign out</button></form></div>
            </details>
        </header>
        <header class="profile-banner">
            <div class="profile-photo">
                @include('poolside.shared.initials')
                <button type="button" aria-label="Change profile picture" @click="tab = 'personal'; $nextTick(() => $root.querySelector('input[type=file]')?.click())"><x-filament::icon icon="heroicon-o-camera" /></button>
            </div>
            <div>
                <h1>{{ auth()->user()->name }}</h1>
                <p>{{ auth()->user()->username ? '@'.auth()->user()->username : 'My profile' }} <span class="profile-status">Active</span></p>
                @if(auth()->user()->created_at)<p>Joined {{ auth()->user()->created_at->timezone('Asia/Manila')->format('M j, Y') }}</p>@endif
            </div>
            <svg viewBox="0 0 240 150" aria-hidden="true" fill="none" stroke="currentColor">
                @foreach (range(0, 6) as $i)
                    <circle cx="184" cy="158" r="{{ 62 + 17 * $i }}"/>
                @endforeach
                <path d="M158 30q2 18 19 20-17 2-19 20-2-18-19-20 17-2 19-20M107 79q2 10 11 12-9 2-11 12-2-10-11-12 9-2 11-12" fill="#d4fa87"/>
            </svg>
        </header>
        <div class="profile-heading"><h2>Financial overview</h2>
            <button type="button" @click="setPrivacy(!masked)" :aria-label="masked ? 'Show amounts' : 'Hide amounts'">
                <span x-show="!masked"><x-filament::icon icon="heroicon-o-eye" /></span>
                <span x-show="masked"><x-filament::icon icon="heroicon-o-eye-slash" /></span>
            </button>
        </div>
        <section class="profile-summary" aria-label="Across your groups">
            @foreach ([['Groups', $groupCount, 'user-group'], ['Contributions', $contributions, 'banknotes'], ['Total savings', $savings, 'wallet'], ['Outstanding debt', $debt, 'credit-card']] as [$label, $value, $icon])
                <span><x-filament::icon :icon="'heroicon-o-'.$icon" />{{ $label }}
                    @if ($loop->first)<strong>{{ $value }}</strong>
                    @else
                        <strong x-cloak x-show="!masked">&#8369;{{ number_format($value) }}</strong>
                        <strong x-show="masked" aria-label="Hidden amount">&bull;&bull;&bull;&bull;</strong>
                    @endif
                </span>
            @endforeach
        </section>
        <nav class="profile-tabs" aria-label="Profile settings">
            @foreach (['personal'=>'Personal information','security'=>'Security','appearance'=>'Appearance','preferences'=>'Preferences'] as $key=>$label)
                <button type="button" :aria-pressed="tab === '{{ $key }}'" @click="tab = '{{ $key }}'">{{ $label }}</button>
            @endforeach
        </nav>
        <section class="profile-options" x-cloak x-show="tab === 'appearance'">
            <h2>Appearance</h2>
            <div class="fi-theme-switcher profile-themes">
                @foreach (['light'=>'sun','dark'=>'moon','system'=>'computer-desktop'] as $mode=>$icon)
                    <button type="button" :aria-pressed="theme === '{{ $mode }}'" @click="theme = '{{ $mode }}'; $dispatch('theme-changed', theme)">
                        <span class="preview-{{ $mode }}"></span>
                        <x-filament::icon :icon="'heroicon-o-'.$icon" />{{ ucfirst($mode) }}
                    </button>
                @endforeach
            </div>
        </section>
        <section class="profile-options" x-cloak x-show="tab === 'preferences'">
            <h2>Preferences</h2>
            <p>Changes apply immediately in this browser.</p>
            <label><input type="checkbox" :checked="masked" @change="setPrivacy($event.target.checked)"> Hide amounts on my profile</label>
            <label><input type="checkbox" :checked="compact" @change="setCompact($event.target.checked)"> Collapse sidebar</label>
        </section>
        <div class="profile-editor" x-show="tab === 'personal' || tab === 'security'"
            @input="dirty = true" @change="dirty = true" @filepond:addfile="dirty = true" @filepond:removefile="dirty = true">
            {{ $this->content }}
        </div>
        @if ($errors->any())
            <div role="alert" wire:key="profile-errors-{{ md5(json_encode($errors->keys())) }}" x-init="tab = '{{ $errors->hasAny(['data.password', 'data.passwordConfirmation']) ? 'security' : 'personal' }}'">{{ $errors->first() }}</div>
        @endif
    </div>
    <x-filament-actions::modals />
    </main>
</div>