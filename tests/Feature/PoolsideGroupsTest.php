<?php

use App\Models\User;
use App\Poolside\Pages\Groups;
use App\Services\GroupAccess;
use App\Services\GroupMembership;
use Filament\Facades\Filament;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Livewire\Livewire;

uses(RefreshDatabase::class);

test('group owners can create and edit a group through the member panel', function () {
    $this->actingAs($owner = User::factory()->create());
    Filament::setCurrentPanel('poolside');
    $page = Livewire::test(Groups::class)->call('show', 'create')->set('settings.name', 'Summer trip')->set('allowCode', true)->call('saveGroup')->assertHasNoErrors()->assertSee('Summer trip');
    $id = $owner->refresh()->last_group_id;
    expect(DB::table('pool_groups')->where('id', $id)->value('code'))->toHaveLength(12);
    $page->call('show', 'settings', $id)->set('settings.goal', 300)->call('saveGroup')->assertHasNoErrors()
        ->call('show', 'members', $id)->assertSee('Invite members')->call('show', 'activity', $id)->assertSee('Updated group settings');
    $this->assertDatabaseHas('pool_groups', ['id' => $id, 'goal' => 300, 'owner' => $owner->id]);
    $this->assertDatabaseCount('pool_entries', 0);
});

test('roles are local to the group and transfer requires an active member', function () {
    [$owner,$member,$other] = User::factory(3)->create()->modelKeys();
    $service = app(GroupMembership::class);
    $id = $service->create($owner, ['name' => 'Summer']);
    $second = $service->create($member, ['name' => 'Winter']);
    DB::table('pool_members')->insert(['group_id' => $id, 'user_id' => $member]);
    expect(GroupAccess::manager($id, $member))->toBeFalse();
    expect(GroupAccess::owner($second, $member))->toBeTrue();
    $service->change($owner, $id, 'promote', $member);
    expect(GroupAccess::manager($id, $member))->toBeTrue();
    expect(fn () => $service->change($member, $id, 'archive'))->toThrow(ValidationException::class, 'Owner access required.');
    expect(fn () => $service->change($owner, $id, 'transfer', $other))->toThrow(ValidationException::class, 'Choose an active member.');
    expect(fn () => $service->change($owner, $id, 'leave'))->toThrow(ValidationException::class, 'Transfer ownership');
    $service->change($owner, $id, 'transfer', $member);
    expect(GroupAccess::manager($id, $owner))->toBeFalse();
    $service->change($owner, $id, 'leave');
    expect(GroupAccess::member($id, $owner))->toBeFalse();
    $this->assertDatabaseHas('pool_events', ['group_id' => $id, 'type' => 'leave', 'user_id' => $owner]);
});

test('unsettled records prevent removal, leaving and archival', function (string $kind, string $reason) {
    [$owner,$member] = User::factory(2)->create()->modelKeys();
    $service = app(GroupMembership::class);
    $id = $service->create($owner, ['name' => 'Summer']);
    DB::table('pool_members')->insert(['group_id' => $id, 'user_id' => $member]);
    if ($kind === 'savings') {
        DB::table('pool_entries')->insert(['group_id' => $id, 'user_id' => $member, 'type' => 'Deposit', 'amount' => 100, 'note' => 'Deposit', 'created_at' => now()]);
    } else {
        DB::table('pool_loans')->insert(['group_id' => $id, 'borrower' => $kind === 'lent' ? $owner : $member, 'lender' => $kind === 'lent' ? $member : $owner, 'principal' => 50, 'own' => 0, 'status' => $kind === 'pending' ? 'Pending' : 'Active', 'due' => today(), 'note' => 'Test']);
    }
    expect(fn () => $service->change($owner, $id, 'remove', $member))->toThrow(ValidationException::class, $reason);
    expect(fn () => $service->change($member, $id, 'leave'))->toThrow(ValidationException::class, $reason);
    expect(fn () => $service->change($owner, $id, 'archive'))->toThrow(ValidationException::class);
    $this->assertDatabaseHas('pool_members', ['group_id' => $id, 'user_id' => $member, 'left_at' => null]);
    $this->assertDatabaseHas('pool_groups', ['id' => $id, 'archived_at' => null]);
})->with([['savings', 'Settle savings'], ['lent', 'money lent'], ['borrowed', 'outstanding debt'], ['pending', 'pending requests']]);

test('an owner can demote and remove a settled inactive member but cannot transfer ownership to them', function () {
    [$owner,$member] = User::factory()->count(2)->create()->modelKeys();
    $service = app(GroupMembership::class);
    $id = $service->create($owner, ['name' => 'School']);
    DB::table('pool_members')->insert(['group_id' => $id, 'user_id' => $member, 'treasurer' => true]);
    DB::table('users')->where('id', $member)->update(['active' => false]);
    expect(fn () => $service->change($owner, $id, 'transfer', $member))->toThrow(ValidationException::class);
    $service->change($owner, $id, 'demote', $member);
    $this->assertDatabaseHas('pool_members', ['user_id' => $member, 'group_id' => $id, 'treasurer' => false]);
    $service->change($owner, $id, 'remove', $member);
    expect(GroupAccess::members($id)->count())->toBe(1);
});
