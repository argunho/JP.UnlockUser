# Development cache file

<!-- start: 2026-12-21 -->
On the local server, loading the group lists from Google (students) and AD (employees) after every restart takes a long time. In **Development** the source data is therefore saved to an encrypted file on the developer's computer and reused on the next login.

**Production is not affected:** there the data is always loaded from Google and AD, as before.

## Where the file is

`%USERPROFILE%\Desktop\Jobb\Files\Unlock.bin`

- The file is outside the project folder, so it is never committed to git or published.
- It is encrypted with DPAPI (`ProtectedData`, scope `CurrentUser`). Only the Windows account that wrote it can read it.
- The file contains the raw source data (students from Google, employees from AD by group). Moderator permissions are not read from it; they are always applied from `catalogs/moderators`.

## How it works

All the code is in `UnlockUser.Server/Services/DashboardService.cs`, region "Development cache file".

1. At login, `AuthenticationController` calls `DashboardService.GetCachedGroupsUsers()`, as before. That controller was not changed.
2. If the memory cache is empty, `GetCachedGroupsUsers()` calls `CacheUsersByGroup(fromDevFile: _env.IsDevelopment())`.
3. In Development, `CacheUsersByGroup` first calls `ReadDevCacheFile()` (private). The file is used when it exists and is younger than **18 hours**, the same as `AbsoluteExpiration` of the group cache.
4. If the file is missing or too old, the data is loaded from Google and AD, and `WriteDevCacheFile()` (private) saves it again.
5. `ReadDevCacheFile()` and `WriteDevCacheFile()` also check `IsDevelopment()` themselves. Outside Development they refuse the call and log a warning.

The manual refresh endpoints (`api/catalog/renew/saved`, `api/task/run/{id}`) still call `CacheUsersByGroup()` without `fromDevFile`. They always load from Google and AD, and in Development they also rewrite the file.

## How to renew the data

| Way | What happens |
|---|---|
| `GET api/develope/cache/load?date=yyyy-MM-dd&renew=true` | Deletes the file, loads from Google/AD and writes the file again. `date` must be today's date (same check as the other `DevelopeController` endpoints). |
| `GET api/develope/cache/load?date=yyyy-MM-dd` | Fills the memory cache from the file, or from Google/AD if the file is missing or too old. |
| Delete `Unlock.bin` | The next login loads from Google/AD and writes a new file. |
| Wait 18 hours | The file is treated as too old and is renewed at the next login. |

`api/develope/cache/load` is in `DevelopeController` and returns `404 NotFound` outside Development. Its response is `{ loaded, savedAt }`, where `savedAt` is the file's last write time.
<!-- end -->
