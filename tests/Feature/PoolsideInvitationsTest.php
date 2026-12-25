<?php

use App\Models\User;
use App\Services\GroupAccess;
use App\Services\GroupInvitations;
use App\Services\GroupMembership;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

uses(RefreshDatabase::class);

test('direct invitations enforce recipient, expiry and capacity on acceptance', function () {
    $this->freezeTime();
    [$owner,$recipient,$other] = User::factory(3)->create()->modelKeys();
    $id = app(GroupMembership::class)->create($owner, ['name' => 'Summer', 'member_limit' => 2, 'privacy' => 'Invite Only']);
    $service = app(GroupInvitations::class);
    $service->send($owner, $id, $recipient);
    $invite = DB::table('pool_invitations')->value('id');
    expect(fn () => $service->send($owner, $id, $recipient))->toThrow(ValidationException::class, 'already pending');
    expect(fn () => $service->respond($other, $invite, 'accept'))->toThrow(ValidationException::class);
    $this->travel(7)->days();
    expect(fn () => $service->respond($recipient, $invite, 'accept'))->toThrow(ValidationException::class);
    $service->send($owner, $id, $recipient);
    $next = DB::table('pool_invitations')->max('id');
    $service->send($owner, $id, $other);
    $service->respond($other, DB::table('pool_invitations')->max('id'), 'accept');
    expect(fn () => $service->respond($recipient, $next, 'accept'))->toThrow(ValidationException::class, 'full');
    expect(GroupAccess::member($id, $other))->toBeTrue();
    $this->assertDatabaseHas('pool_invitations', ['id' => $next, 'status' => 'pending']);
});

test('codes recheck eligibility, expire at Manila midnight and can be revoked', function () {
    $this->travelTo(now('Asia/Manila')->startOfDay()->addHours(23)->addMinutes(59));
    [$owner,$recipient] = User::factory(2)->create()->modelKeys();
    $membership = app(GroupMembership::class);
    $id = $membership->create($owner, ['name' => 'Summer']);
    $service = app(GroupInvitations::class);
    $service->configure($owner, $id, 'generate');
    $code = DB::table('pool_groups')->value('code');
    $service->configure($owner, $id, 'expiry', today('Asia/Manila')->toDateString());
    expect($service->byCode($recipient, $code)['name'])->toBe('Summer');
    $this->travel(1)->minute();
    expect(fn () => $service->byCode($recipient, $code, true, $id))->toThrow(ValidationException::class, 'expired');
    $service->configure($owner, $id, 'generate');
    $fresh = DB::table('pool_groups')->value('code');
    expect(fn () => $service->byCode($recipient, $code))->toThrow(ValidationException::class);
    DB::table('users')->where('id', $recipient)->update(['active' => false]);
    expect(fn () => $service->byCode($recipient, $fresh))->toThrow(ValidationException::class, 'Active account');
    DB::table('users')->where('id', $recipient)->update(['active' => true]);
    $service->byCode($recipient, $fresh, true, $id);
    expect(fn () => $service->byCode($recipient, $fresh))->toThrow(ValidationException::class, 'Already a member.');
    $membership->change($owner, $id, 'remove', $recipient);
    $service->configure($owner, $id, 'disable');
    expect(fn () => $service->byCode($recipient, $fresh))->toThrow(ValidationException::class);
    $membership->edit($owner, $id, ['name' => 'Summer', 'privacy' => 'Invite Only']);
    expect(fn () => $service->configure($owner, $id, 'generate'))->toThrow(ValidationException::class);
});

test('archive cancels invitations, blocks edits, and preserves history on restore', function () {
    [$owner,$recipient] = User::factory(2)->create()->modelKeys();
    $membership = app(GroupMembership::class);
    $id = $membership->create($owner, ['name' => 'Summer']);
    app(GroupInvitations::class)->send($owner, $id, $recipient);
    $membership->change($owner, $id, 'archive');
    $this->assertDatabaseHas('pool_invitations', ['group_id' => $id, 'status' => 'cancelled']);
    expect(fn () => $membership->edit($owner, $id, ['name' => 'Changed']))->toThrow(ValidationException::class);
    $membership->change($owner,$id,'restore');
    $this->assertDatabaseHas('pool_groups',['id' => $id, 'archived_at' => null, 'name' => 'Summer']);
    $this->assertDatabaseHas('pool_events',['group_id' => $id, 'type' => 'archive']);
});
