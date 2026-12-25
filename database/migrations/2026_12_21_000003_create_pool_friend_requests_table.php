<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('pool_friend_requests', function (Blueprint $table) {
            $table->id();
            $table->foreignId('sender_id')->constrained('users');
            $table->foreignId('recipient_id')->constrained('users');
            $table->string('status')->default('pending');
            $table->timestamps();
            $table->index(['recipient_id', 'status']);
            $table->index(['sender_id', 'status']);
        });
        Schema::create('pool_friend_events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('actor_id')->constrained('users');
            $table->foreignId('other_id')->constrained('users');
            $table->string('action');
            $table->timestamp('created_at');
        });

        DB::table('pool_friends')->whereColumn('user_id', 'friend_id')->delete();
        $oneWay = DB::table('pool_friends as f')->leftJoin('pool_friends as reverse_link', function ($join) {
            $join->on('reverse_link.user_id', 'f.friend_id')->on('reverse_link.friend_id', 'f.user_id');
        })->whereNull('reverse_link.user_id')->get(['f.user_id', 'f.friend_id']);
        foreach ($oneWay as $link) {
            DB::table('pool_friend_requests')->insert(['sender_id' => $link->user_id, 'recipient_id' => $link->friend_id]);
            DB::table('pool_friends')->where((array) $link)->delete();
        }
    }

    public function down(): void
    {
        foreach (DB::table('pool_friend_requests')->whereNull('created_at')->where('status', 'pending')->get() as $request) {
            DB::table('pool_friends')->insertOrIgnore(['user_id' => $request->sender_id, 'friend_id' => $request->recipient_id]);
        }
        Schema::dropIfExists('pool_friend_events');
        Schema::dropIfExists('pool_friend_requests');
    }
};
