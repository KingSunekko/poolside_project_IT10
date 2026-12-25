<?php

namespace App\Poolside\Auth;

use App\Services\Poolside;
use Filament\Forms\Components\FileUpload;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Components\Utilities\Get;
use Filament\Schemas\Schema;
use Filament\Support\Icons\Heroicon;
use Illuminate\Support\Facades\DB;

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

    protected function getViewData(): array
    {
        $ids = app(Poolside::class)->groups()->pluck('id');
        $savings = DB::table('pool_entries')->whereIn('group_id', $ids)->where('user_id', auth()->id())->sum('amount');
        $debt = DB::table('pool_loans')->whereIn('group_id', $ids)->where('borrower', auth()->id())->where('status', 'Active')->get()->sum(fn (object $loan): int => Poolside::debt($loan));

        $contributions = DB::table('pool_entries')->whereIn('group_id', $ids)->where('user_id', auth()->id())->where('type', 'Deposit')->sum('amount');

        return ['contributions' => $contributions, 'groupCount' => $ids->count(), 'savings' => $savings, 'debt' => $debt];
    }

    protected function afterSave(): void
    {
        $this->dispatch('profile-saved');
    }

    public function form(Schema $schema): Schema
    {
        return $schema->components([
            Section::make('Personal details')
                ->extraAttributes(['class' => 'personal-panel'])
                ->icon(Heroicon::OutlinedUser)
                ->columns(2)
                ->schema([
                    $this->getNameFormComponent(),
                    $this->getEmailFormComponent(),
                    Register::usernameField(),
                    Register::phoneField(),
                    FileUpload::make('avatar')->label('Profile picture')->columnSpanFull()
                        ->image()->imageAspectRatio('1:1')->automaticallyCropImagesToAspectRatio()
                        ->automaticallyResizeImagesMode('cover')->automaticallyUpscaleImagesWhenResizing(false)
                        ->automaticallyResizeImagesToWidth('500')->automaticallyResizeImagesToHeight('500')
                        ->imagePreviewHeight('180')
                        ->placeholder('Drag and drop your photo or <span class="filepond--label-action">Browse files</span>')
                        ->extraFieldWrapperAttributes(['class' => 'photo-upload'])
                        ->disk('local')->directory('avatars')->visibility('private')
                        ->preventFilePathTampering()->acceptedFileTypes(['image/jpeg', 'image/png', 'image/webp'])
                        ->maxSize(2048)->helperText(view('poolside.auth.photo-controls')),

                ]),
            Section::make('Password and security')
                ->extraAttributes(['class' => 'security-panel'])
                ->icon(Heroicon::OutlinedLockClosed)
                ->description('Leave the new password fields blank to keep your current password.')
                ->columns(2)
                ->schema([
                    $this->getPasswordFormComponent()
                        ->columnSpan(fn (Get $get) => filled($get('password')) ? 1 : 'full'),
                    $this->getPasswordConfirmationFormComponent(),
                ]),
            $this->getCurrentPasswordFormComponent()->columnSpanFull(),
        ]);
    }
}
