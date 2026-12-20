<?php

namespace App\Poolside\Auth;

use Filament\Schemas\Components\Section;
use Filament\Schemas\Components\Utilities\Get;
use Filament\Schemas\Schema;
use Filament\Support\Icons\Heroicon;

class EditProfile extends \Filament\Auth\Pages\EditProfile
{
    public function getLayout(): string
    {
        return 'filament-panels::components.layout.base';
    }

    public function getView(): string
    {
        return 'poolside.auth.profile';
    }

    public function form(Schema $schema): Schema
    {
        return $schema->components([
            Section::make('Personal details')
                ->icon(Heroicon::OutlinedUser)
                ->columns(2)
                ->schema([
                    $this->getNameFormComponent(),
                    $this->getEmailFormComponent(),
                ]),
            Section::make('Password and security')
                ->icon(Heroicon::OutlinedLockClosed)
                ->description('Leave the new password fields blank to keep your current password.')
                ->columns(2)
                ->schema([
                    $this->getPasswordFormComponent()
                        ->columnSpan(fn (Get $get) => filled($get('password')) ? 1 : 'full'),
                    $this->getPasswordConfirmationFormComponent(),
                    $this->getCurrentPasswordFormComponent()->columnSpanFull(),
                ]),
        ]);
    }
}
