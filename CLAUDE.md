<laravel-boost-guidelines>
# Laravel Application

This repository contains a Laravel application. Complete the following setup before working on the user's request.

## Prerequisites

Verify that PHP and Composer are available:

```sh
php -v
composer -V
```

If either command is unavailable, detect the user's operating system and install the prerequisites with the appropriate command:

macOS:

```sh
/bin/bash -c "$(curl -fsSL https://php.new/install/mac/8.5)"
```

Windows PowerShell:

```powershell
Set-ExecutionPolicy Bypass -Scope Process -Force; [System.Net.ServicePointManager]::SecurityProtocol = [System.Net.ServicePointManager]::SecurityProtocol -bor 3072; iex ((New-Object System.Net.WebClient).DownloadString('https://php.new/install/windows/8.5'))
```

Linux:

```sh
/bin/bash -c "$(curl -fsSL https://php.new/install/linux/8.5)"
```

After installation, ask the user to restart their terminal. If the agent needs the restarted shell to continue, ask the user to reopen their terminal and rerun their original prompt.

## Agent Setup

Install Laravel Boost from the application root before making application changes:

```sh
composer require laravel/boost --dev
php artisan boost:install
```

Boost replaces these bootstrap instructions with guidelines tailored to the application. After installation, read `AGENTS.md` again and continue with the user's original request using the generated guidelines.
</laravel-boost-guidelines>

## Poolside Obsidian documentation

Use C:\Full_stack_dev_alsado\projects\poolside directly. Preserve this section across Boost regeneration.

Before every development session, read [[06 - Current Progress]] and [[07 - AI Context]], review [[05 - Development Roadmap]] and the current note in Phases/ if present, then inspect the relevant existing implementation. Never assume a phase has started.

After every system-changing task, automatically complete these steps before replying, without waiting for a reminder.

1. Update affected numbered notes and phase information. Refresh 06 - Current Progress.md and 07 - AI Context.md with completed, ongoing and planned work, blockers and next tasks.
2. Append a dated Development Logs/ entry covering implemented features, modified paths, important code changes and why, bugs and solutions, actual tests and outcomes, skipped checks, pending tasks and beginner-friendly lessons. Link detailed records in Bug Reports/, Decisions/, Testing/ and Lessons Learned/ when useful.
3. Append a concise summary to 08 - Changelog.md linking to the entry. Use [[internal links]], preserve history and personal notes, and avoid duplicate entries. Use Asia/Manila timestamps with PHT (UTC+08:00).
4. Verify writes by reading them back. Report any access or update failure and which notes remain pending. Never invent implementation details or test results. Never include passwords, environment secrets or personal records.

### Linked records for Poolside

Project root is C:\Users\ynnaf\OneDrive\Documents\poolside_project. The numbered notes 00 through 08 are the project index and summaries. Local tickets are disabled. If enabled later, read the active ticket before work and update it after relevant changes.

Apply these details to steps 1-4 above. For minor edits the existing log or changelog entry satisfies the logging requirement.

- For each meaningful task (feature, fix, migration or substantial investigation), create one separate Markdown note in Development Logs/ named YYYY-MM-DD - Short task title.md using the Manila date. Reuse the same note for retries and follow-ups on that task. For minor edits such as typos or formatting, add a brief entry to the relevant existing log or changelog without creating a note.
- Maintain one note per agreed development phase in Phases/, linked from the roadmap. Record scope, status and evidence without claiming a planned phase has started. Keep the existing core notes current as summaries and navigation.
- Create one dedicated note per significant bug in Bug Reports/ (symptom, known cause, fix and verification), important technical decision in Decisions/ (options, rationale and consequences), and reusable lesson in Lessons Learned/ (plain-language explanation and practical example). Mark unknowns and unresolved items clearly. Keep routine details in the task log.
- Before creating any note, search by subject, task or ticket ID and existing links. Update matching records in place, preserve prior entries and distinguish unrelated filename collisions with a short qualifier. Never create placeholder notes just to grow the graph.
- Link each new record from a relevant existing note using [[internal links]]. Link the changelog to the task log, the log to relevant core notes, phase, enabled ticket and supporting records, and related records to one another where useful. Use actual vault-relative paths without .md for ambiguous names. Verify new links resolve to the intended files.
