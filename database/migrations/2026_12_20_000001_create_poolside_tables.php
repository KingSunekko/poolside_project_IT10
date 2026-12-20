<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $t) {
            $t->boolean('is_admin')->default(false);
        });
        Schema::create('pool_groups', function (Blueprint $t) {
            $t->id();
            $t->string('name');
            $t->foreignId('owner')->constrained('users');
        });
        Schema::create('pool_members', function (Blueprint $t) {
            $t->foreignId('group_id')->constrained('pool_groups');
            $t->foreignId('user_id')->constrained('users');
            $t->primary(['group_id', 'user_id']);
        });
        Schema::create('pool_friends', function (Blueprint $t) {
            $t->foreignId('user_id')->constrained('users');
            $t->foreignId('friend_id')->constrained('users');
            $t->primary(['user_id', 'friend_id']);
        });
        Schema::create('pool_loans', function (Blueprint $t) {
            $t->id();
            $t->foreignId('group_id')->constrained('pool_groups');
            $t->foreignId('borrower')->constrained('users');
            $t->foreignId('lender')->constrained('users');
            $t->bigInteger('principal');
            $t->bigInteger('own');
            $t->bigInteger('paid')->default(0);
            $t->date('due');
            $t->string('note');
            $t->string('status')->default('Pending');
            $t->timestamps();
        });
        foreach (['pool_entries', 'pool_events'] as $table) {
            Schema::create($table, function (Blueprint $t) use ($table) {
                $t->id();
                $t->foreignId('group_id')->constrained('pool_groups');
                $t->foreignId('user_id')->constrained('users');
                if ($table === 'pool_entries') {
                    $t->bigInteger('amount');
                    $t->string('type');
                }
                $t->text('note');
                $t->timestamp('created_at');
            });
        }
    }

    public function down(): void
    {
        foreach (['pool_events', 'pool_entries', 'pool_loans', 'pool_friends', 'pool_members', 'pool_groups'] as $table) {
            Schema::dropIfExists($table);
        }
        Schema::table('users', fn (Blueprint $t) => $t->dropColumn('is_admin'));
    }
};
