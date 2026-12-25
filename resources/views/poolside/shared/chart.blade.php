@php
    $samples = [];
    foreach (range(30, 0, 5) as $offset) {
        $day = $today->copy()->subDays($offset);
        $samples[$offset ? $day->format('M j') : 'Today'] = $entries->where('d', '<=', $day->toDateString())->sum('n');
    }
    $peak = max($samples);
    $points = [];
    foreach (array_values($samples) as $index => $amount) {
        $points[] = ($index * 100).','. (170 - $amount / max(1, $peak) * 154);
    }
@endphp
<section>
    <div class="row"><h2>{{ ($group['manager'] ?? false) ? 'Group cash balance' : 'My savings balance' }}</h2><small>Last 30 days</small></div>
    <p class="tick">Peak sampled balance · {{ $money($peak) }}</p>
    <svg class="chart" viewBox="-6 0 612 180" preserveAspectRatio="none">
        <defs><linearGradient id="fill" x2="0" y2="1"><stop stop-color="#80d59b" stop-opacity=".5"/><stop offset="1" stop-color="#80d59b" stop-opacity=".03"/></linearGradient></defs>
        @foreach ([16,67,119,170] as $y)
            <path d="M0 {{ $y }}h600" stroke="#dde6df" stroke-dasharray="5 5"/>
        @endforeach
        <polygon points="0,170 {{ implode(' ', $points) }} 600,170" fill="url(#fill)"/>
        <polyline points="{{ implode(' ', $points) }}" stroke="#21815b" stroke-width="4" stroke-linejoin="round" fill="none"/>
        @foreach ($samples as $amount)
            <circle cx="{{ $loop->index * 100 }}" cy="{{ 170 - $amount / max(1, $peak) * 154 }}" r="5" fill="white" stroke="#21815b" stroke-width="3"><title>{{ $money($amount) }}</title></circle>
        @endforeach
    </svg>
    <div class="row tick">
        @foreach ($samples as $label => $amount)
            <span title="{{ $money($amount) }}">{{ $label }}</span>
        @endforeach
    </div>
</section>
