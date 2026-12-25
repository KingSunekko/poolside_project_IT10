    <aside id="sidebar">
        <strong><img src="{{ asset('poolside-logo.png') }}" alt="Poolside" width="156" style="display: block; max-width: 100%; height: auto; background: white; border-radius: 10px"></strong>
        <nav id="nav">
            @foreach (['dashboard', 'analysis', 'history', 'borrowing', 'groups', 'friends', 'users', 'activity-log'] as $slug)
                @continue($slug === 'users' && !auth()->user()->is_admin)
                @if ($slug === 'dashboard') <small>OVERVIEW</small> @endif
                @if ($slug === 'groups') <small>MANAGE</small> @endif
                <button title="{{ ucfirst($slug) }}" @class(['active' => $page === $slug]) onclick="location.assign('/poolside/{{ $slug }}')">
                    @include('poolside.shared.icon', ['icon' => $slug])
                    <span>{{ ucfirst(str_replace('-', ' ', $slug)) }}</span>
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
