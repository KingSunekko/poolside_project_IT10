<svg class="ps-art" viewBox="0 0 600 320" aria-hidden="true" fill="none">
    <defs>
        <linearGradient id="water" x2="0" y2="1">
            <stop stop-color="#3b977a"/><stop offset="1" stop-color="#103d32"/>
        </linearGradient>
        <linearGradient id="coin" x2=".8" y2="1">
            <stop stop-color="#eeffbe"/><stop offset="1" stop-color="#b8ec67"/>
        </linearGradient>
    </defs>
    <g stroke="#528873" stroke-width="1">
        @foreach ([110, 143, 177] as $radius)
            <circle cx="308" cy="201" r="{{ $radius }}" stroke-dasharray="3 6"/>
        @endforeach
    </g>
    <circle cx="308" cy="156" r="96" fill="#29684e"/>
    <path d="M0 206Q88 127 181 176T348 174T600 132V320H0Z" fill="#1e604b"/>
    <path d="M0 161Q83 232 236 197T431 180T600 198V320H0Z" fill="url(#water)"/>
    <g stroke="#83c5a5" stroke-linecap="round" opacity=".65">
        <path d="M42 218h89m-56 13h91m291-19h94m-71 14h39M190 284h175m-43 12h85"/>
    </g>
    <ellipse cx="298" cy="250" rx="188" ry="25" fill="#103d32" opacity=".6"/>
    @foreach ([[182, 241, 4], [398, 241, 7], [310, 258, 2]] as [$x, $y, $count])
        <g transform="translate({{ $x }} {{ $y }})" stroke="#174933" stroke-width="2.5">
            @for ($i = 0; $i < $count; $i++)
                <g transform="translate(0 {{ -13 * $i }})">
                    <path d="M-61-12v13a61 17 0 0 0 122 0v-13" fill="#87bd53"/>
                    <ellipse cy="-12" rx="61" ry="17" fill="url(#coin)"/>
                    <ellipse cy="-12" rx="47" ry="11" stroke="#91c15a" stroke-width="1.5"/>
                </g>
            @endfor
        </g>
    @endforeach
    <g transform="rotate(-16 296 135)" stroke="#174933" stroke-width="3">
        <circle cx="282" cy="132" r="77" fill="#8abb4d"/>
        <circle cx="294" cy="132" r="77" fill="url(#coin)"/>
        <circle cx="294" cy="132" r="63" stroke="#94c754"/>
        <path d="M278 173V94h22a23 23 0 0 1 0 46h-22m-13-28h67m-67 11h67" stroke="#246244" stroke-width="8" stroke-linecap="round"/>
    </g>
    <path fill="#e4ffac" d="M150 79q3 22 22 24-19 3-22 24-3-21-22-24 19-2 22-24M421 43q3 17 17 19-14 2-17 19-2-17-17-19 15-2 17-19M476 112q2 12 12 14-10 2-12 14-2-12-12-14 10-2 12-14"/>
</svg>
