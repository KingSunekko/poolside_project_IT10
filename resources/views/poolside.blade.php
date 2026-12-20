<div id="poolside" wire:ignore>
    <aside>
        <strong><i>≋</i> Poolside</strong>
        <nav id="nav">
            @foreach (['dashboard', 'analysis', 'history', 'borrowing', 'groups', 'friends', 'users', 'activity-log'] as $slug)
                @if ($slug === 'dashboard') <small>OVERVIEW</small> @endif
                @if ($slug === 'groups') <small>MANAGE</small> @endif
                <button @class(['active' => $page === $slug]) onclick="location.assign('/poolside/{{ $slug }}')">
                    @include('poolside.shared.icon', ['icon' => $slug])
                    {{ ucfirst(str_replace('-', ' ', $slug)) }}
                </button>
            @endforeach
        </nav>
        <footer class="profile-footer">
            <a class="profile-link" href="{{ url('/poolside/profile') }}">
                @include('poolside.shared.initials')
                <span class="profile-label"><b>{{ auth()->user()->name }}</b><span>My profile</span></span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>
            </a>
        </footer>
    </aside>
    <main>
        <header id="topbar">
            <div class="flex">
                @include('poolside.shared.icon', ['icon' => 'groups'])
                <select aria-label="Group" onchange="save('switch', {id: this.value})">
                    @forelse ($groups as $item)
                        <option value="{{ $item['id'] }}" @selected($item['id'] === $group['id'])>{{ $item['name'] }}</option>
                    @empty
                        <option>No group</option>
                    @endforelse
                </select>
            </div>
            <div class="flex">
                <a class="account" href="/poolside/profile">@include('poolside.shared.person', ['person' => $uid])</a>
                <button class="link" form="logout">Sign out</button>
            </div>
        </header>
        <div id="content">
            <div class="row intro">
                <div>
                    <h1>{{ ucfirst(str_replace('-', ' ', $page)) }}</h1>
                    <small>{{ $group['name'] ?? 'No group selected' }} · {{ $members->count() }} members</small>
                </div>
                <div class="flex">
                    @if (!$group && $page !== 'friends')
                        <button class="primary" onclick="edit('create')">＋ Create group</button>
                    @else
                        @include('poolside.shared.actions')
                    @endif
                </div>
            </div>
            @if (!$group && $page !== 'friends')
                <section><h2>Start a savings group</h2><p>Create a group or ask an owner to add your registered email.</p></section>
            @endif
            @include('poolside.'.$page)
        </div>
    </main>
    @include('poolside.shared.forms')
    <div id="toast" role="status"></div>
    <form id="logout" method="post" action="{{ route('filament.poolside.auth.logout') }}">@csrf</form>
</div>
