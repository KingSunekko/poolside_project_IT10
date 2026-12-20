<?php

namespace App\Filament\Resources\Students\Schemas;

use Filament\Forms\Components\TextInput;
use Filament\Schemas\Schema;

class StudentForm
{
    public static function configure(Schema $schema): Schema
    {
        return $schema
            ->components([
                TextInput::make('id_number')
                    ->required(),
                TextInput::make('name')
                    ->required(),
                TextInput::make('gender'),
                TextInput::make('year_level'),
                TextInput::make('course'),
            ]);
    }
}
