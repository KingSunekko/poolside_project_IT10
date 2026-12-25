<?php

use App\Models\User;
use App\Poolside\Pages\Friends;
use App\Services\Friendships;
use Filament\Facades\Filament;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Livewire\Livewire;

uses(RefreshDatabase::class);

test('only the recipient accepts a request and removing a friend preserves shared savings', function () {
    [$sender, $recipient, $other] = User::factory()->count(3)->create();
    $service = app(Friendships::class);
    $service->change($sender->id, $recipient->id, 'send');

    foreach ([[$sender, $sender, 'send'], [$sender, $recipient, 'send'], [$recipient, $sender, 'send'], [$sender, $recipient, 'accept'], [$recipient, $sender, 'cancel'], [$other, $sender, 'accept']] as [$actor, $target, $action]) {
        expect(fn () => $service->change($actor->id, $target->id, $action))->toThrow(ValidationException::class);
    }

    $this->assertDatabaseCount('pool_friends', 0);
    $service->change($recipient->id, $sender->id, 'accept');
    $this->assertDatabaseCount('pool_friends', 2);
    $group = DB::table('pool_groups')->insertGetId(['name' => 'Summer', 'owner' => $sender->id]);
    foreach ([$sender, $recipient] as $member) {
        DB::table('pool_members')->insert(['group_id' => $group, 'user_id' => $member->id]);
    }
    DB::table('pool_entries')->insert(['group_id' => $group, 'user_id' => $sender->id, 'amount' => 100, 'type' => 'deposit', 'note' => '', 'created_at' => now()]);
    $service->change($sender->id, $recipient->id, 'remove');
    $this->assertDatabaseCount('pool_friends', 0);
    $this->assertDatabaseCount('pool_members', 2);
    $this->assertDatabaseHas('pool_entries', ['group_id' => $group, 'amount' => 100]);
});

test('discovery exposes public fields and request history stays private', function () {
    [$sender, $recipient, $other] = User::factory()->count(3)->create();
    $sender->update(['username' => 'sample_sender']);
    $recipient->update(['username' => 'sample_recipient']);
    $inactive = User::factory()->create(['active' => false, 'username' => 'sample_inactive']);
    Filament::setCurrentPanel('poolside');
    $this->actingAs($sender);
    Livewire::test(Friends::class)->set('friendTab', 'find')
        ->assertSee($recipient->username)->assertDontSee($recipient->email)->assertDontSee($inactive->username)
        ->call('changeFriend', $inactive->id, 'send')->assertHasErrors('friend')
        ->call('changeFriend', $recipient->id, 'send')->assertSee('Sent a friend request')
        ->call('changeFriend', $recipient->id, 'cancel')->assertSee('Cancelled a friend request')
        ->call('changeFriend', $recipient->id, 'send');
    $this->actingAs($recipient);
    $this->get('/poolside/friends?friendTab=incoming')->assertOk()->assertSee($sender->username);
    Livewire::test(Friends::class)->set('friendTab', 'incoming')->assertSee($sender->username)
        ->call('changeFriend', $sender->id, 'decline')->assertSee('Declined a friend request');
    $this->actingAs($other);
    Livewire::test(Friends::class)->assertDontSee('Private activity');
});

test('legacy reciprocal links survive while one-way links need consent', function () {
    $migration = require database_path('migrations/2026_12_21_000003_create_pool_friend_requests_table.php');
    $migration->down();
    [$a, $b, $c] = User::factory()->count(3)->create();
    DB::table('pool_friends')->insert([
        ['user_id' => $a->id, 'friend_id' => $b->id],
        ['user_id' => $b->id, 'friend_id' => $a->id],
        ['user_id' => $c->id, 'friend_id' => $b->id],
    ]);
    $migration->up();

    $this->assertDatabaseCount('pool_friends', 2);
    $this->assertDatabaseMissing('pool_friends', ['user_id' => $c->id]);
    $this->assertDatabaseHas('pool_friend_requests', ['sender_id' => $c->id, 'recipient_id' => $b->id, 'status' => 'pending']);
});

test('friends can be invited from a managed group without immediate membership', function () {
    [$owner, $friend] = User::factory()->count(2)->create();
    app(Friendships::class)->change($owner->id, $friend->id, 'send');
    app(Friendships::class)->change($friend->id, $owner->id, 'accept');
    $group = DB::table('pool_groups')->insertGetId(['name' => 'Summer', 'owner' => $owner->id]);
    DB::table('pool_members')->insert(['group_id' => $group, 'user_id' => $owner->id]);
    Filament::setCurrentPanel('poolside');
    $this->actingAs($owner);
    Livewire::test(Friends::class)->assertSee('Invite to group')
        ->call('inviteFriend', $friend->id, $group)->assertHasNoErrors()->assertSee('Group invitation sent.');
    $this->assertDatabaseHas('pool_invitations', ['group_id' => $group, 'recipient_id' => $friend->id]);
    $this->assertDatabaseMissing('pool_members', ['group_id' => $group, 'user_id' => $friend->id]);
});
