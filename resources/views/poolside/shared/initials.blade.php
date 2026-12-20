<span class="profile-initials" aria-hidden="true">{{ str(auth()->user()->name)->squish()->explode(' ')->take(2)->map(fn ($part) => mb_strtoupper(mb_substr($part, 0, 1)))->implode('') }}</span>
