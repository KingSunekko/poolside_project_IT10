<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Student extends Model
{
    protected $fillable = [
        'id_number',
        'name',
        'gender',
        'year_level',
        'course'
    ];

    protected $casts = [
        'course' => 'array'
    ];
}
