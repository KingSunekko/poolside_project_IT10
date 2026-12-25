<?php

use App\Models\User;
use App\Poolside\Pages\Dashboard;
use App\Services\Poolside;
use Filament\Facades\Filament;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Validation\ValidationException;
use Livewire\Livewire;

uses(RefreshDatabase::class);

test('members can create groups and contribute through Filament', function () {
    $this->get('/poolside/register')->assertOk();
    $this->actingAs(User::factory()->create());
    Filament::setCurrentPanel('poolside');
    Livewire::test(Dashboard::class)
        ->call('record', 'create', ['name' => 'Weekend'])->assertReturned(null);
    Livewire::test(Dashboard::class)
        ->call('record', 'deposit', ['amount' => 150])->assertReturned(null);
    $this->assertDatabaseHas('pool_entries', ['amount' => 150]);
});

test('members can use the panel without access to student administration', function () {
    $this->get('/poolside/dashboard')->assertRedirect();
    $this->actingAs($user = User::factory()->create());
    $this->get('/admin')->assertForbidden();
    $this->get('/poolside/dashboard')->assertOk();
    app(Poolside::class)->run('create', ['name' => 'Weekend']);
    foreach (['dashboard', 'analysis', 'history', 'borrowing', 'groups', 'friends', 'activity-log'] as $slug) {
        $this->get('/poolside/'.$slug)->assertOk()->assertSeeText('Weekend')->assertSee('<h1>'.ucfirst(str_replace('-', ' ', $slug)).'</h1>', false);
    }
});

test('only the lender can release a shortfall and only the borrower can repay', function () {
    [$a,$b,$other] = User::factory()->count(3)->create();
    $pool = app(Poolside::class);
    $this->actingAs($a);
    $pool->run('create', ['name' => 'Weekend']);
    DB::table('pool_members')->insert(['group_id' => $pool->group()->id, 'user_id' => $b->id]);
    $pool->run('deposit', ['amount' => 1000]);
    $this->actingAs($b);
    $pool->run('deposit', ['amount' => 100]);
    $pool->run('spend', ['amount' => 400, 'note' => 'Trip', 'lender' => $a->id, 'due' => today('Asia/Manila')->addDay()->toDateString()]);
    $id = DB::table('pool_loans')->value('id');
    expect(fn () => $pool->run('approve', ['id' => $id]))->toThrow(ValidationException::class);
    expect(DB::table('pool_entries')->sum('amount'))->toEqual(1100);
    $this->actingAs($other);
    expect($pool->group())->toBeNull();
    expect(fn () => $pool->run('approve', ['id' => $id]))->toThrow(ValidationException::class);
    $this->actingAs($a);
    $pool->run('approve', ['id' => $id]);
    expect(DB::table('pool_entries')->sum('amount'))->toEqual(700);
    expect(fn () => $pool->run('repay', ['id' => $id, 'amount' => 300]))->toThrow(ValidationException::class);
    $this->actingAs($b);
    $this->travel(2)->days();
    $this->get('/poolside/borrowing')->assertOk()->assertSee('poolside.js')->assertSeeText('Overdue')->assertSeeText('Fees ₱500')->assertSeeText('₱800 · Trip');
    $pool->run('repay', ['id' => $id, 'amount' => 300]);
    expect(DB::table('pool_loans')->value('status'))->toBe('Active');
    $pool->run('repay', ['id' => $id, 'amount' => 500]);
    expect(DB::table('pool_loans')->value('status'))->toBe('Paid');
});

test('approval rechecks funds and cannot debit a changed balance', function () {
    [$a,$b] = User::factory()->count(2)->create();
    $pool = app(Poolside::class);
    $this->actingAs($a);
    $pool->run('create', ['name' => 'Trip']);
    DB::table('pool_members')->insert(['group_id' => $pool->group()->id, 'user_id' => $b->id]);
    $pool->run('deposit', ['amount' => 100]);
    $this->actingAs($b);
    $pool->run('borrow', ['amount' => 100, 'note' => 'Train', 'lender' => $a->id, 'due' => today('Asia/Manila')->addDay()->toDateString()]);
    $this->actingAs($a);
    $pool->run('spend', ['amount' => 40, 'note' => 'Bus']);
    $id = DB::table('pool_loans')->value('id');
    expect(fn () => $pool->run('approve', ['id' => $id]))->toThrow(ValidationException::class);
    expect(DB::table('pool_entries')->sum('amount'))->toEqual(60);
    $pool->run('decline', ['id' => $id]);
    expect(DB::table('pool_loans')->value('status'))->toBe('Declined');
});

test('members see group totals without another member spending details and stale tabs cannot post', function () {
    [$owner,$member] = User::factory()->count(2)->create();
    $this->actingAs($owner);
    $pool = app(Poolside::class);
    $pool->run('create', ['name' => 'One']);
    $first = $pool->group()->id;
    DB::table('pool_members')->insert(['group_id' => $first, 'user_id' => $member->id]);
    $pool->run('deposit', ['amount' => 900]);
    $pool->run('spend', ['amount' => 100, 'note' => 'Private purchase']);
    $this->actingAs($member);
    $this->get('/poolside/dashboard')->assertOk()->assertSeeText('800')->assertDontSeeText('Private purchase');
    $this->get('/poolside/activity-log')->assertDontSeeText('Private purchase');
    $pool->run('create', ['name' => 'Two']);
    expect(fn () => $pool->run('deposit', ['amount' => 50], $first))->toThrow(ValidationException::class);
    $pool->run('switch', ['id' => $first]);
    session()->forget('pool.'.$member->id);
    expect($pool->group()->id)->toBe($first);
    DB::table('pool_members')->where('user_id', $member->id)->where('group_id', $first)->update(['left_at' => now()]);
    expect($pool->group()->id)->not->toBe($first);
    expect(DB::table('pool_entries')->sum('amount'))->toEqual(800);
});
