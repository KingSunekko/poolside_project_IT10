<span class="avatar">{{ mb_strtoupper(mb_substr(str($users[$person])->explode(' ')->map(fn ($word) => mb_substr($word, 0, 1))->implode(''), 0, 2)) }}</span> {{ $users[$person] }}
