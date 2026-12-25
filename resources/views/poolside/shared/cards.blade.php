<div class="grid">
    <section class="hero">
        <svg class=art viewBox="0 0 150 150"><circle cx="120" cy="110" r="99" fill="none" stroke="#44856d"/><circle cx="120" cy="110" r="83" fill="none" stroke="#44856d"/>@foreach(range(0,4) as $i) <ellipse cx="91" cy="{{ 137 - $i * 10 }}" rx="43" ry="15" fill="#98cb5b" stroke="#175641" stroke-width="2"/> @endforeach<g transform="rotate(-24 87 62)"><circle cx="87" cy="62" r="38" fill="#90ba55" stroke="#175641" stroke-width="2"/><circle cx="92" cy="60" r="38" fill="#d4fa87" stroke="#175641" stroke-width="2"/><circle cx="92" cy="60" r="30" fill="none" stroke="#88b751" stroke-width="2"/><text x="77" y="75" font-size="44" font-weight="bold" fill="#236044">₱</text></g><path fill="#e5ffac" d="M26 40l4 12 10 4-10 3-4 12-4-12-10-3 10-4z"/></svg>
        <b>Group savings</b>
        <div class="amount">{{ $money($group['cash'] ?? 0) }}</div>
        <small>Available cash</small>
    </section>
    <section>
        <div class="row"><b>My savings</b>@include('poolside.shared.icon', ['icon' => 'groups'])</div>
        <div class="amount">{{ $money($balances[$uid] ?? 0) }}</div>
        <small>Available to spend</small>
    </section>
    <section>
        <div class="row"><b>My debt</b>@include('poolside.shared.icon', ['icon' => 'borrowing'])</div>
        <div class="amount">{{ $money($debts[$uid] ?? 0) }}</div>
        <small>{{ empty($debts[$uid]) ? 'No outstanding loans' : 'Includes accrued fees' }}</small>
    </section>
</div>
