# UnlockUser

## 2026-12-29 11:10 — Moderators list: skip members without extensionAttribute9

When catalogs/moderators is rebuilt from the permission security groups (RenewUsersCachedList), a member whose extensionAttribute9 is empty or "0" is no longer saved in the list.

- UnlockUser.Server/IServices/LocalUserService.cs:111-115 — modified (added the extensionAttribute9 check after the expired account check)

## 2026-12-29 10:50 — Header: dev menu button also for DevelopTeam

DevelopTeam must always have full access, so the dev menu button is now shown for UUAdmin or DevelopTeam.

- unlockuser.client/src/components/blocks/Header.jsx:184 — modified (condition is now `access?.uuAdmin || access?.devTeam`)

## 2026-12-29 10:45 — Header: removed the non-existent access?.develop check

The dev menu button checked `access?.develop`, a key that the `access` object does not have (it has `devTeam`), so the check was always false. Removed at the user's request. The behavior is unchanged: the button is shown for UUAdmin.

- unlockuser.client/src/components/blocks/Header.jsx:184 — modified (condition is now `access?.uuAdmin`)

## 2026-12-29 10:30 — AppLayout: redirect loop for users without openAccess

The menu did not work for other admins, and the password change in UserManager "flickered and came back".
Cause: AppLayout built `urls` from `OpenLinks.filter(x => x.access)`, but the links lost the `access` flag on 2026-12-21, so the set was always empty.
Every page under AppLayout then redirected a user without openAccess (and not a manager) to `/search/{group}`, including the page they were already on.
Each navigate made a new location, so the redirect repeated. The Header closed the menu on every location change, and FetchContext cleared `response`, so the password result disappeared and the form came back.
Now only the IT pages (ITLinks, the links the menu shows for openAccess) are closed for a user without openAccess, and there is no navigation to the current path.

- unlockuser.client/src/layouts/AppLayout.jsx:13 — modified (imports ITLinks instead of OpenLinks)
- unlockuser.client/src/layouts/AppLayout.jsx:39-44 — modified (`isManager` and the empty `urls` set replaced by `restricted`)
- unlockuser.client/src/layouts/AppLayout.jsx:57-68 — modified (condition uses `restricted`; navigates only when the target differs from the current path)

## 2026-12-29 09:00 (AccessGrant: the grant button shows that it is sending)

"Lägg upp godkända behörigheter" stayed active without a spinner after "Ja". `loading ?? pending` always took `loading` (false is not null), and the FetchContext state set inside the form action is not rendered until the action is finished; the form action's own `pending` was never used. Now `loading || pending`: the button is disabled and shows the circle while the request runs.

- unlockuser.client/src/pages/auth/AccessGrant.jsx:184-185 — modified: `loading || pending` for loading and disabled

## 2026-12-28 14:45 (Settings, Jämför studenter: the result on the page)

"Jämför" shows the result under the button instead of only in the console: the number of students from Google, from AD and the difference. An error from the server is shown as a message.

- unlockuser.client/src/pages/auth/Settings.jsx:5 — modified: Paper, Typography imports
- unlockuser.client/src/pages/auth/Settings.jsx:30-41 — modified: compareResult state, onCompare keeps the counts
- unlockuser.client/src/pages/auth/Settings.jsx:159-171 — added: the result boxes

## 2026-12-28 14:30 (Skicka mail, Urval: templates; Urval addresses as receivers)

- Urval sends the entered addresses as `emails` (the receivers), the other groups send them as `copyTo` (the copy to the group), also on the server (SendEmailFormModel.Emails).
- Urval shows two ready texts, "Mall: chef" (how a manager applies for own permissions and for an employee) and "Mall: anställd" (how an employee applies). A click puts the title and the text into the form and the editor, where they can be changed before sending. The texts have the look of the system mails (blue headings and an "Öppna Unlock User" button).

- UnlockUser.Server/FormModels/SendEmailFormModel.cs:17 — added: Emails
- UnlockUser.Server/Controllers/SendEmailController.cs:93-99 — added: the Emails addresses are receivers
- unlockuser.client/src/models/EmailTemplates.jsx:1-60 — added: the two templates
- unlockuser.client/src/pages/auth/FormEmail.jsx:5, 27, 38 — modified/added: Description icon, EmailTemplates import, template state
- unlockuser.client/src/pages/auth/FormEmail.jsx:101-114 — modified: addresses as emails for Urval, copyTo for the groups
- unlockuser.client/src/pages/auth/FormEmail.jsx:127 — modified: the template is cleared after sending
- unlockuser.client/src/pages/auth/FormEmail.jsx:196-205 — added: template buttons
- unlockuser.client/src/pages/auth/FormEmail.jsx:208-211, 221 — modified: the title and the editor take the template

## 2026-12-28 14:00 (Skicka mail, Urval: chefer had no e-mail)

The managers catalog is saved without e-mail addresses, they are taken from the cached employees; when the employees cache was empty, the "Chefer" search had no names. The receivers endpoint fills the employees cache first.

- UnlockUser.Server/Controllers/SendEmailController.cs:10, 17 — modified: DashboardService injected
- UnlockUser.Server/Controllers/SendEmailController.cs:28 — added: GetCachedGroupsUsers before reading the cache

## 2026-12-28 13:45 (Skicka mail, Urval: pick receivers by name)

With "Urval" the e-mail form shows radio buttons Chefer / Moderatorer / Anställda and a "Sök på namn" field: the chosen person's e-mail is added to the "E-post" field (comma separated, once). New endpoint GET api/sendEmail/receivers/{source} returns names and e-mails (managers from catalogs/managers, the e-mail from the cached employees when it is missing; moderators from catalogs/moderators; employees from the cache without politicians).

Bug fixed on the way: the form read `copyTo` from the form data, but the field is called `emails`, so the entered addresses were never sent ("Ingen"/"Kopia" did not work).

- UnlockUser.Server/Controllers/SendEmailController.cs:3, 10, 16 — modified: IMemoryCache
- UnlockUser.Server/Controllers/SendEmailController.cs:18-60 — added: GET receivers/{source}
- unlockuser.client/src/pages/auth/FormEmail.jsx:4 — modified: RadioGroup, Radio, FormControlLabel, Autocomplete imports
- unlockuser.client/src/pages/auth/FormEmail.jsx:30-34 — added: emails, source, receivers state
- unlockuser.client/src/pages/auth/FormEmail.jsx:54-73 — added: loading the receivers, onPickReceiver
- unlockuser.client/src/pages/auth/FormEmail.jsx:96 — modified: reads "emails" instead of "copyTo" (bug fix)
- unlockuser.client/src/pages/auth/FormEmail.jsx:117 — modified: the field is cleared after sending
- unlockuser.client/src/pages/auth/FormEmail.jsx:147-171 — added: radio buttons and the name search
- unlockuser.client/src/pages/auth/FormEmail.jsx:176-177 — modified: the address field is controlled

## 2026-12-28 13:30 (Skicka mail: "Urval" instead of "Ingen", the field is "E-post")

The last recipient option in "Skicka mail" is called "Urval" (the chosen addresses only) instead of "Ingen", and with "Urval" the address field is labelled "E-post" instead of "Kopia", because the addresses are the receivers. The server treats "Urval" as "Ingen" did (no group, only the entered addresses); "Ingen" still works for old links.

- unlockuser.client/src/pages/auth/FormEmail.jsx:80 — modified: "urval" (and "ingen") send no group
- unlockuser.client/src/pages/auth/FormEmail.jsx:104 — modified: the option label "Urval"
- unlockuser.client/src/pages/auth/FormEmail.jsx:122 — modified: the field label "E-post" for Urval, otherwise "Kopia"
- UnlockUser.Server/Controllers/SendEmailController.cs:26-27 — modified: "Urval" is not a group

## 2026-12-28 13:00 (Start page: the manager info as a snackbar)

The manager info (12:30) is shown as a snackbar at the bottom right instead of an alert above the search form: the blue filled background, larger text (18px), a close button (closed only for this visit), and the "Mina behörigheter" link as a white label with blue text so it stands out.

- unlockuser.client/src/pages/auth/Home.jsx:5 — modified: Snackbar import
- unlockuser.client/src/pages/auth/Home.jsx:76 — added: showManagerInfo state
- unlockuser.client/src/pages/auth/Home.jsx:304-314 — modified: the alert moved from above the search form into a Snackbar under the results

## 2026-12-28 12:30 (Start page: info for a manager without own permissions)

A manager without permission groups and without open/limited access sees a blue info alert on the start page: a greeting with the name, that the own employees can be searched and permissions applied for them here, and that the manager has no own permissions, with a link to Mina behörigheter.

- unlockuser.client/src/pages/auth/Home.jsx:4-5 — modified: Link and Alert imports
- unlockuser.client/src/pages/auth/Home.jsx:73-76 — added: managerWithoutAccess
- unlockuser.client/src/pages/auth/Home.jsx:263-269 — added: the info alert above the search form

## 2026-12-28 12:15 (Informations artiklar: redirect without permissions)

Opening /web/articles by its address without permission groups and without open/limited access now redirects to the start page (/search), as the menu link is already hidden for such a user.

- unlockuser.client/src/routes/AppRoutes.jsx:2 — modified: redirect import
- unlockuser.client/src/routes/AppRoutes.jsx:40-51 — added: Claim import and articlesLoader
- unlockuser.client/src/routes/AppRoutes.jsx:185 — modified: the articles route uses articlesLoader

## 2026-12-28 12:00 (Hidden menu: no "Informations artiklar" without permissions)

A user without permission groups and without open/limited access (e.g. a manager without permissions) saw an empty "Informations artiklar" page. The link is not shown in the menu for such a user.

- unlockuser.client/src/components/menu/HiddenMenu.jsx:11-12 — added: Claim import
- unlockuser.client/src/components/menu/HiddenMenu.jsx:46-51 — added: the articles link is filtered out without permission groups and access

## 2026-12-28 11:45 (Settings forms in a column; own request password in a modal)

- Settings: every tab is a form in the same style as the other forms (`form-manual`, full width fields one under another, FormButtons with confirmation) instead of one horizontal row. The employee field and the username/password fields are shared render functions (functions, not inner components, so the fields keep the focus). The per-button `selected` spinner state was removed, FormButtons shows the loading.
- DecisionForm (own request, Mina behörigheter): the password field under the form was removed. "Skicka ansökan" → "Ja" in the confirmation opens a modal (ModalForm, as the login check in Overview) with the password field; Enter or the send button sends the request. A wrong password is shown in the modal, on success the modal closes. The password is cleared after each try.

- unlockuser.client/src/pages/auth/Settings.jsx:5, 10, 23 — modified: imports (FormControl, InputLabel, FormButtons; no Paper/Button/icons), shared row sizes removed
- unlockuser.client/src/pages/auth/Settings.jsx:30-98 — modified: setSelected calls and the selected state removed
- unlockuser.client/src/pages/auth/Settings.jsx:100-204 — modified: onFormSubmit, userField, credentialFields and the five forms in a column
- unlockuser.client/src/components/forms/DecisionForm.jsx:5-6, 12 — modified: imports (InputAdornment, IconButton, CircularProgress, Send, ModalForm)
- unlockuser.client/src/components/forms/DecisionForm.jsx:30 — added: passwordModal state
- unlockuser.client/src/components/forms/DecisionForm.jsx:58-93 — modified: onSubmit opens the modal for the own request, onCloseModal, send()
- unlockuser.client/src/components/forms/DecisionForm.jsx:170-198 — modified: the password field moved into ModalForm
- unlockuser.client/src/components/forms/DecisionForm.jsx:201, 206 — modified: the message is hidden while the modal is open; the button no longer waits for the password

## 2026-12-28 11:10 (Settings: MUI Tabs, one form at a time)

The Settings forms are switched with MUI Tabs (Jämför studenter, Uppdatera studenter, Grupp, Ändra attribut, Lås upp); only the chosen form is shown. Switching a tab clears the last response message; tabs are disabled while a request is pending.

- unlockuser.client/src/pages/auth/Settings.jsx:6 — modified: Tabs, Tab imports
- unlockuser.client/src/pages/auth/Settings.jsx:28 — added: tabs labels
- unlockuser.client/src/pages/auth/Settings.jsx:34 — added: tab state
- unlockuser.client/src/pages/auth/Settings.jsx:117-122 — added: Tabs
- unlockuser.client/src/pages/auth/Settings.jsx:127-284 — modified: each Paper shown only for its tab (`tab === N && ...`)

## 2026-12-28 10:50 (Settings "Ändra attribut": dynamic OU, Kommun by default)

Some users were not changed when they are outside OU=Kommun. The "Ändra attribut" block got an "OU" field (default "Kommun"); the server searches the user only in that OU (`OU={name},DC=alvesta,DC=local`, the domain part from ADParams:Container is added). Only the Develop attribute endpoint passes the OU; all other AD calls work as before.

- UnlockUser.Server/IServices/ADService.cs:561, 568-570 — modified: UpdateUserAttribute takes an optional container
- UnlockUser.Server/IServices/ADService.cs:624-652 — modified: GetSecureContext takes an optional OU, adds "OU=" and the domain container
- UnlockUser.Server/Interface/IADService.cs:29 — modified: container parameter
- UnlockUser.Server/FormModels/GroupMemberFormModel.cs:35 — added: UserAttributeFormModel.Container
- UnlockUser.Server/Controllers/DevelopController.cs:261 — modified: passes the OU, "Kommun" when empty
- unlockuser.client/src/pages/auth/Settings.jsx:65 — modified: container "Kommun" in the attribute state
- unlockuser.client/src/pages/auth/Settings.jsx:224-227 — added: "OU" field

## 2026-12-28 10:20 (Security: the own-employee check in ManagerEmployee)

`ManagerEmployee` compared the employee's manager with himself (`managerUsername ?? ...`), so the "own employee" check always passed and any manager could apply for any employee. It compares with the logged in user again.

- UnlockUser.Server/Controllers/AccessController.cs:824 — modified: `logged` is the logged in user's username

## 2026-12-28 10:00 (Manager without permission groups: menu, Mina behörigheter, own access request)

A manager without permission groups gets the menu button again (instead of "Logga ut") with "Mina behörigheter". There the manager applies for own permissions with the same form as for an employee, confirmed with the own password (as on the AccessDecision page). The request is saved as approved and goes as a Topdesk Behörighetsansökan to the IT department, the manager gets a copy by e-mail. The password is only checked against AD, never stored or logged.

- UnlockUser.Server/Controllers/AccessController.cs:183-214 — added: GET access/self (groups by the manager's division, offices, schools, open case)
- UnlockUser.Server/Controllers/AccessController.cs:663-765 — added: POST access/self (password check, approved request, Topdesk case, copy mail)
- unlockuser.client/src/components/forms/DecisionForm.jsx:22-28, 41-45, 58-69, 82, 86-95, 146-156, 164 — modified/added: `self` mode (api access/self, own text, password field, password cleared after sending)
- unlockuser.client/src/pages/auth/Permissions.jsx:11, 21-24, 40, 46-51 — modified/added: DecisionForm for a manager without permission groups, the "saknar behörighet" message hidden then
- unlockuser.client/src/components/blocks/Header.jsx:42-43 — modified: onlyLogout only for forbidden, the manager condition removed
- unlockuser.client/src/components/menu/HiddenMenu.jsx:34, 36, 39 — modified: `access?.` (access is null for a manager without access)

## 2026-12-23 22:00 (Settings: "Lås upp" block)

New Settings block "Lås upp" for the DevelopTeam endpoint `POST api/develop/user/unlock`: Användare (list or typed username), Användarnamn, Lösenord and a "Lås upp" button. The account is unlocked only if it is locked; the password is cleared after the request and never kept.

- unlockuser.client/src/pages/auth/Settings.jsx:5 — modified: LockOpen icon import
- unlockuser.client/src/pages/auth/Settings.jsx:74-83 — added: unlock state and onUnlock
- unlockuser.client/src/pages/auth/Settings.jsx:84 — modified: comment (the dropdown is shared by all blocks)
- unlockuser.client/src/pages/auth/Settings.jsx:242-272 — added: "Lås upp" block

## 2026-12-23 21:45 (Settings: typed username; start page notifications; hidden menu active link)

- The "Användare" fields in Settings accept a typed username (freeSolo), so a user who is not in the employee list can still be sent to the server.
- The start page shows notifications at the bottom left while there are cases to handle: orange "Topdesk ärenden" (opens /topdesk/cases) and green "Behörighetsansökningar" (opens /topdesk/cases/access/requests). They follow the same roles as the Topdesk endpoints and come back on every visit until the cases are handled; closing one hides it for that visit only.
- Hidden menu: only the link with the longest matching url is active, so "Behörighetsbegäran" (/topdesk/cases/access/requests) no longer lights up "Topdesk ärende" (/topdesk/cases) as well.

- unlockuser.client/src/pages/auth/Settings.jsx:74-77 — added: OptionLabel, MemberValue helpers
- unlockuser.client/src/pages/auth/Settings.jsx:162-170, 202-210 — modified: freeSolo, value, getOptionLabel, isOptionEqualToValue, onChange, onInputChange in both "Användare" fields
- unlockuser.client/src/components/blocks/PendingCasesAlert.jsx:1-72 — added: Snackbar with the Topdesk and access request notifications
- unlockuser.client/src/pages/auth/Home.jsx:11, 300-301 — modified: PendingCasesAlert import and use
- unlockuser.client/src/components/menu/HiddenMenu.jsx:6 — modified: useLocation import
- unlockuser.client/src/components/menu/HiddenMenu.jsx:43-50 — added: activeUrl (the longest matching link url)
- unlockuser.client/src/components/menu/HiddenMenu.jsx:84-86 — modified: the active class uses activeUrl instead of NavLink isActive

## 2026-12-23 21:00 (Develop: unlock an employee if the account is locked)

New DevelopTeam endpoint `POST api/develop/user/unlock`: it checks the employee's account and unlocks it only if it is locked, otherwise it answers that the user is not locked. It writes to AD with the logged in user's own credentials (the entered username must match the logged in user), and the password is never stored or logged. The existing `UserController` unlock (session admin credentials) is unchanged.

- UnlockUser.Server/FormModels/GroupMemberFormModel.cs:42-55 — added: UserUnlockFormModel (Member, Username, Password)
- UnlockUser.Server/IServices/ADService.cs:585-603 — added: UnlockLockedUser
- UnlockUser.Server/Interface/IADService.cs:30 — added: UnlockLockedUser
- UnlockUser.Server/Controllers/DevelopController.cs:273-298 — added: POST user/unlock

## 2026-12-23 20:45 (Develop: add/remove a group member, change an AD attribute, [Authorize] on the controller)

Settings (DevelopTeam only) can now add or remove a user in one of the app's AD groups (a "Ta bort" checkbox switches the action) and change one AD attribute (e.g. mail) of an employee. Both write to AD with the logged in user's own credentials: the entered username must match the logged in user, and the password is never stored or logged. Identity, password, account state and group-link attributes are blocked. `[Authorize(Roles = "DevelopTeam")]` moved from each endpoint to the DevelopController class, and the open GET methods got `[AllowAnonymous]`, so they work as before.

- UnlockUser.Server/IServices/ADService.cs:490-545 — modified: ManageSecurityGroupMembership takes optional authUsername/authPassword (the ADParams service account only when none are passed)
- UnlockUser.Server/IServices/ADService.cs:558-583 — added: UpdateUserAttribute (sets the attribute or clears it on an empty value)
- UnlockUser.Server/Interface/IADService.cs:27-29 — modified: new parameters and UpdateUserAttribute
- UnlockUser.Server/FormModels/GroupMemberFormModel.cs:1-41 — added: GroupMemberFormModel (with Remove) and UserAttributeFormModel
- UnlockUser.Server/Controllers/DevelopController.cs:9 — modified: [Authorize(Roles = "DevelopTeam")] on the class
- UnlockUser.Server/Controllers/DevelopController.cs:23-108 — modified: [AllowAnonymous] on students, users, user/by, cache/load; group/options uses the OptionGroups helper; per-method [Authorize] removed (also students/compare, students/update)
- UnlockUser.Server/Controllers/DevelopController.cs:211-273 — added: POST group/membership (add or remove) and POST user/attribute
- UnlockUser.Server/Controllers/DevelopController.cs:276-297 — added: Helpers region with ProtectedAttributes and OptionGroups
- unlockuser.client/src/pages/auth/Settings.jsx:5-6 — modified: Remove, Save, FormControlLabel, Checkbox imports
- unlockuser.client/src/pages/auth/Settings.jsx:51-78 — modified/added: group request goes to develop/group/membership with remove; attribute state, onUpdateAttribute, UserOption
- unlockuser.client/src/pages/auth/Settings.jsx:140-220 — modified/added: "Ta bort" checkbox and switching title/button; new "Ändra attribut" block

## 2026-12-23 19:55 (Manager without permission groups: log out button, no "Avdelning/Skola", no console.log in Settings)

A manager without permission groups and without open/limited access only works with the own employees: the header shows "Logga ut" instead of the menu button (as for an unauthorized user), and the search hides the "Avdelning/Skola" checkbox.

- unlockuser.client/src/components/blocks/Header.jsx:42-43 — added: `onlyLogout` (forbidden, or IsManager without groups and access)
- unlockuser.client/src/components/blocks/Header.jsx:195,205 — modified: menu button / log out button use `onlyLogout` instead of `forbidden`
- unlockuser.client/src/components/blocks/SearchForm.jsx:13-15 — added: import of `Claim`
- unlockuser.client/src/components/blocks/SearchForm.jsx:43-48 — added: `onlyOwnEmployees` (empty entries of `"".split(",")` are ignored)
- unlockuser.client/src/components/blocks/SearchForm.jsx:83 — modified: "Avdelning/Skola" checkbox hidden when `onlyOwnEmployees`
- unlockuser.client/src/pages/auth/Settings.jsx:34-38 — modified: `console.log(res)` in `onCompare` removed (the user asked)

## 2026-12-23 19:30 (The user's test values removed after testing)

The user tested `POST api/access/manager/{username}` with hardcoded values and asked to remove them.

- UnlockUser.Server/Controllers/AccessController.cs:556 — modified: `OpenCase(employee.SamAccountName)` again (test username removed)
- UnlockUser.Server/Controllers/AccessController.cs:580 — modified: `ManagerEmail = manager.EmailAddress` again (test e-mail removed)
- UnlockUser.Server/Controllers/AccessController.cs:602 — deleted: test line that overwrote `request.Email`
- unlockuser.client/src/components/forms/DecisionForm.jsx:51 — deleted: test line `username = "…"` in `onSubmit`

## 2026-12-23 19:15 (Manager form looks like the search block)

- unlockuser.client/src/components/forms/SearchBlock.jsx:226-228 — modified: the Paper around DecisionForm uses `elevation={3}`, `w-100` and `p: 3` as the search block (was `variant="outlined"`, `pt: 2, pb: 2`); 19:20 — `minHeight: "200px"` added

## 2026-12-23 19:00 (Manager form: the manager is resolved from the employee's DN via a User model)

The user pointed out that `employee.Manager` is a distinguished name, not a username: the employee is now turned into a `User` model and `GetUserManagers` gives the closest manager's username, which is compared with the logged in user's `username` claim.

- UnlockUser.Server/Controllers/AccessController.cs:679-693 — modified: `ManagerEmployee` uses `GetUserManagers(new User { … })` instead of `FindUser(employee.Manager)` and compares the manager's username with the claim

## 2026-12-23 18:40 (GET methods in the GET region, POST methods in the POST region)

The user's rule: every GET endpoint in `#region GET`, every POST endpoint in `#region POST`, so a GET and a POST with the same route are not mixed up. Methods were only moved, their code is unchanged.

- UnlockUser.Server/Controllers/AccessController.cs:119-180 — modified (moved): `GetDecision` and `GetManagerRequest` into `#region GET`
- UnlockUser.Server/Controllers/AccessController.cs:402-627 — modified (moved): `PostDecision` and `PostManagerRequest` into `#region POST`
- UnlockUser.Server/Controllers/AccessController.cs — deleted: the mixed regions "Manager decision" and "Manager request from Overview"
- UnlockUser.Server/Controllers/DevelopController.cs:116-152 — modified (moved): `GetGroupOptions` to the end of the GET region
- UnlockUser.Server/Controllers/DevelopController.cs:154-156 — added: `#endregion` / `#region POST`; `CompareStudents` and `UpdateStudents` are now in the POST region

## 2026-12-23 18:20 (Settings "Lägg till i grupp": dropdown lists for group and user)

The user wanted dropdown lists instead of text fields. Groups: the app's AD groups from appsettings (`PermissionsGroups` + `RolesByGroup` keys) without the Studenter and Politiker groups. Users: employees from the "personal" cache without politicians (no students).

- UnlockUser.Server/Controllers/DevelopController.cs:10,15 — modified/added: `IConfiguration config` injected as `_config`
- UnlockUser.Server/Controllers/DevelopController.cs:179-217 — added: `GET api/develop/group/options` (DevelopTeam) → `{ groups, users }`
- unlockuser.client/src/pages/auth/Settings.jsx:2,6,16 — modified/added: imports `useEffect`, `Autocomplete`, `ApiRequest`
- unlockuser.client/src/pages/auth/Settings.jsx:64-75 — added: `options` state, loaded on mount
- unlockuser.client/src/pages/auth/Settings.jsx:130-149 — modified: "Gruppnamn" and "Användare att lägga till" are Autocomplete lists (same 190px width); the username of the chosen user is sent as `member`

## 2026-12-23 18:00 (Settings: all blocks look alike)

The user wants order: the same field size, button size and margins in every block, the fields lined up as in a table (right aligned, so Användarnamn/Lösenord stand under each other).

- unlockuser.client/src/pages/auth/Settings.jsx:20-25 — added: shared `fieldSx` (190px), `buttonSx` (130px × 40px), `paperSx`, `rowStyle`
- unlockuser.client/src/pages/auth/Settings.jsx — modified: all 3 Papers, 2 field rows, 6 TextFields and 3 Buttons use the shared styles

## 2026-12-23 17:50 (Settings: new block "Lägg till i grupp")

The 17:40 checkbox in the students block was not what the user wanted and was reverted (Settings.jsx restored to the committed version, the checkbox was never committed). Instead a separate block below "Uppdatera studenter": group name + username + button. The user will write the server part.

- unlockuser.client/src/pages/auth/Settings.jsx:5 — modified: import `Add` (plus icon, the user did not want a person icon)
- unlockuser.client/src/pages/auth/Settings.jsx:42-52 — added: `membership` state and `onAddToGroup` → `POST api/develop/group/add` with `{ groupName, member, username, password }` (endpoint not made yet); username prefilled from the token, the password is cleared after the request
- unlockuser.client/src/pages/auth/Settings.jsx:98-124 — added: the "Lägg till i grupp" block (Gruppnamn, Användare att lägga till, Användarnamn, Lösenord, button)

## 2026-12-23 17:10 (One shared rule for which groups a user can apply for)

The "Personal for everyone, Studenter only for Utbildningsförvaltningen / Arbete och Lärande" rule was written twice; it now lives in one place.

- UnlockUser.Server/Extensions/GroupsApplyToExtension.cs:1-19 — added: `GroupsApplyToExtension.GroupsApplyTo(division)`
- UnlockUser.Server/Controllers/AuthenticationController.cs:431 — modified: GroupsApplyTo claim for Unauthorized uses the shared rule (the inline division check was removed)
- UnlockUser.Server/Controllers/AccessController.cs:517,551 — modified: the manager endpoints use the shared rule
- UnlockUser.Server/Controllers/AccessController.cs — deleted: private helper `GroupsFor`

## 2026-12-23 16:55 (Manager request endpoints also for DevelopTeam)

- UnlockUser.Server/Controllers/AccessController.cs:506,540 — modified: `[Authorize(Roles = "IsManager,DevelopTeam")]` on GET/POST `api/access/manager/{username}`
- UnlockUser.Server/Controllers/AccessController.cs:693-694 — modified: DevelopTeam skips the "own employee" check; the employee's own manager from AD is used for the request

## 2026-12-23 16:40 (Manager applies for permissions for an own employee from Overview)

A manager who opened an own employee without permissions saw an empty RequestForm (it is the logged in user's own request and needs the `groupsApplyTo` claim). Now the manager gets a form like AccessDecision (groups, all my employees/offices, schools). The request is saved as approved by the manager, a Topdesk case is created for IT, IT grants it on AccessGrant as before. No password: the manager is logged in.

- UnlockUser.Server/Controllers/AccessController.cs:395-399 — modified: PostDecision uses the new `ApprovedScope` helper instead of its own scope check (same rules and messages)
- UnlockUser.Server/Controllers/AccessController.cs:502-625 — added: `GET api/access/manager/{username}` and `POST api/access/manager/{username}` (role IsManager; only the manager's own employee; one open case per employee)
- UnlockUser.Server/Controllers/AccessController.cs:644-701 — added: helpers `ApprovedScope`, `GroupsFor` (Studenter only in the education divisions), `ManagerEmployee` (employee + logged in manager check)
- unlockuser.client/src/components/forms/DecisionForm.jsx:1-146 — added: the manager's form
- unlockuser.client/src/components/forms/SearchBlock.jsx:12,226 — modified: `DecisionForm` instead of `RequestForm` when `showRequest`

## 2026-12-23 16:20 (Test console.log calls removed)

The user's rule: remove test `console.log` calls before every commit (`console.error` stays).

- unlockuser.client/src/pages/auth/Home.jsx:108 — deleted: `console.log(Claim("roles"))`
- unlockuser.client/src/pages/auth/Overview.jsx:37 — deleted: `console.log(isManager)`

## 2026-12-23 15:00 (Managers were logged in like users without rights)

The `IsManager` role was added after the `Roles` claim had already been written to the token, so the client (Overview.jsx `roles.includes("IsManager")`) did not see it and redirected managers to search. A manager without app AD groups was also marked `Unauthorized` before the check ran. The check now runs right after the roles are added from `RolesByGroup`.

- UnlockUser.Server/Controllers/AuthenticationController.cs:361-371 — modified (moved): the `IsManager` check from the `if (!isUnathorized)` block into the role-adding `else` block, before `if (roles.Count == 0)`; the redundant `!kcLogin` was dropped (this block never runs for KC login)
- UnlockUser.Server/Controllers/AuthenticationController.cs:373 — modified (15:20): the user wanted IsManager in both blocks (authorized and Unauthorized). A user whose only role is `IsManager` now also gets `Unauthorized` (request-access flow) and keeps `IsManager` in the token

## 2026-12-23 16:00 (Overview crashed for managers: "hasPermission before initialization")

`showRequest` read `hasPermission` before its `const` declaration. It only failed once `isManager` became true (before, `&&` short-circuited). Also guarded the `.map` calls against users without permissions.

- unlockuser.client/src/components/forms/SearchBlock.jsx:33 — deleted: `showRequest` from its old place
- unlockuser.client/src/components/forms/SearchBlock.jsx:44-46 — modified: `(offices ?? [])`, `(groups ?? [])`, `(schools ?? [])` before `.map`
- unlockuser.client/src/components/forms/SearchBlock.jsx:49 — added (moved): `showRequest` right after `hasPermission`

## 2026-12-23 15:45 (Managers could not open an employee's Overview)

The arrow "Gå till" opens `/search/overview/view/user/:id`, but the redirect effect in AppLayout sent every user without `openAccess` back to `/search/overview` (the `urls` set is always empty, because no OpenLinks item has an `access` field). Managers are now let through.

- unlockuser.client/src/layouts/AppLayout.jsx:39 — added: `isManager` from the `roles` claim
- unlockuser.client/src/layouts/AppLayout.jsx:55 — modified: `&& !isManager` added to the redirect condition

## 2026-12-23 14:30 (Students update only with the logged in user's own credentials)

The user's requirements: AD writes are made only as the current user; the password is never stored or shown anywhere; the username may be kept.

- UnlockUser.Server/Controllers/DevelopController.cs:10,14 — modified/added: `ICredentialsService` injected as `_credentials`
- UnlockUser.Server/Controllers/DevelopController.cs:149 — modified: `[Authorize(Roles = "DevelopTeam")]` restored (it had been commented out), so the logged in user is known
- UnlockUser.Server/Controllers/DevelopController.cs:157-162 — added: the entered username must equal the `username` claim, otherwise a warning is returned and nothing is written
- unlockuser.client/src/pages/auth/Settings.jsx:15-16 — added: import of `Claim`
- unlockuser.client/src/pages/auth/Settings.jsx:33 — modified: the username field is prefilled with the logged in user's username; the password starts empty and is cleared after each request

## 2026-12-23 14:10 (Students update with AD credentials from the Settings page)

The Settings page has a second block with username and password fields and a button that calls `api/develop/students/update`. These credentials are passed down to the AD write. The username and password that were hardcoded in the working copy of `UpdateStudentEmail` (never committed) were removed.

- unlockuser.client/src/pages/auth/Settings.jsx:2,5,6 — modified: imports `useState`, `Sync`, `TextField`
- unlockuser.client/src/pages/auth/Settings.jsx:19,23,54 — modified: `selected` state, so only the clicked button shows the spinner
- unlockuser.client/src/pages/auth/Settings.jsx:28-37 — added: `credentials` state and `onUpdate` (POST with username/password, clears the password afterwards)
- unlockuser.client/src/pages/auth/Settings.jsx:60-81 — added: "Uppdatera studenter" block (Användarnamn, Lösenord, Uppdatera button)
- UnlockUser.Server/FormModels/StudentsUpdateFormModel.cs:1-15 — added: `Username`, `Password` (Required)
- UnlockUser.Server/Controllers/DevelopController.cs:149-158 — modified: `UpdateStudents([FromBody] StudentsUpdateFormModel)`, validation, passes the credentials on
- UnlockUser.Server/Interface/IEduCloudService.cs:6 — modified: `UpdateStudents(string username, string password)`
- UnlockUser.Server/IServices/EduCloudService.cs:62,103 — modified: new signature, credentials passed to `UpdateStudentEmail`
- UnlockUser.Server/Interface/IADService.cs:24 — modified: `UpdateStudentEmail(username, email, authUsername, authPassword)`
- UnlockUser.Server/IServices/ADService.cs:540-542 — modified: uses the passed credentials; the hardcoded username/password lines were removed

## 2026-12-23 13:45 (EduCloud: only @edualvesta.se e-mails)

- UnlockUser.Server/IServices/EduCloudService.cs:45-46 — modified: filter 4 in `GetPersonsFromEduCloud`, keeps only persons whose `eduPersonPrincipalNames[0]` ends with `@edualvesta.se`

## 2026-12-23 13:30 (appsettings.json no longer tracked by git)

appsettings.json holds real secrets and must never be committed or pushed again. It was removed from the git index; the local file is kept. History was not rewritten.

- .gitignore:242-245 — added: `/UnlockUser.Server/appsettings.json`
- UnlockUser.Server/appsettings.json — deleted from git tracking only (`git rm --cached`), the file stays on disk

## 2026-12-23 13:15 (EduCloud keys in appsettings.Example.json)

The user's rule: appsettings.json is never committed, only appsettings.Example.json. The EduCloud keys were added there with empty values.

- UnlockUser.Server/appsettings.Example.json:57 — modified: `,` after the `Access` section
- UnlockUser.Server/appsettings.Example.json:59-67 — added: `EduCloud` section (AuthUrl, SessionId, ClientId, ClientSecret, BaseUrl) with empty values

## 2026-12-23 13:00 (EduCloud GetToken: POST with client credentials)

The token request must be a POST with a form body, as in the user's Postman request, not a GET.

- UnlockUser.Server/IServices/EduCloudService.cs:133-146 — modified: `GetAsync(url)` replaced by a POST `HttpRequestMessage` with form `client_id`, `client_secret`, `grant_type` (the user's config variables), plus a `Skolid.SessionId` cookie when `EduCloud:SessionId` is set

## 2026-12-23 12:35 (Develop endpoint for EduCloud UpdateStudents)

- UnlockUser.Server/Controllers/DevelopController.cs:10 — modified: `IEduCloudService eduCloudService` added to the constructor
- UnlockUser.Server/Controllers/DevelopController.cs:13 — added: `_eduCloudService` field
- UnlockUser.Server/Controllers/DevelopController.cs:144-162 — added: `POST api/develop/students/update` (DevelopTeam only), calls `UpdateStudents`; writes to AD

## 2026-12-23 11:45 (UpdateStudents: step 1, match EduCloud with AD)

First step of the user's `UpdateStudents`: keep only the EduCloud students whose key (civicNo) matches extensionAttribute1 (IdentityNumber) of an AD student.

- UnlockUser.Server/IServices/EduCloudService.cs:67-77 — added: `adIdentityNumbers` HashSet and `matchedEcStudents` dictionary
- UnlockUser.Server/IServices/EduCloudService.cs:79-85 — added (11:55): `matchedAdStudents`, AD students filtered to the same students as `matchedEcStudents`, DistinctBy IdentityNumber so both have the same count
- UnlockUser.Server/IServices/EduCloudService.cs:87-92 — added (12:05): `mismatched`, AD students whose extensionAttribute9 differs from the EduCloud e-mail
- UnlockUser.Server/IServices/ADService.cs:282 — modified (12:05): `GetStudents()` puts extensionAttribute9 into `Email` instead of userPrincipalName
- UnlockUser.Server/IServices/EduCloudService.cs:94-112 — added (12:20): step 4, writes the EduCloud e-mail into extensionAttribute9 of each `mismatched` student; errors are logged per student; the result count is logged. Replaces `throw new NotImplementedException()`
- UnlockUser.Server/IServices/ADService.cs:538-552 — added (12:20): `UpdateStudentEmail(username, email)`, sets extensionAttribute9 with the ADParams service account
- UnlockUser.Server/Interface/IADService.cs:24 — modified (12:20): `UpdateStudentEmail` added to the interface

## 2026-12-23 11:20 (GetPersonsFromEduCloud returns a dictionary)

The user asked for civicNo.value and the e-mail only. The method now returns `Dictionary<string, string>` with key = `civicNo.value` and value = `eduPersonPrincipalNames[0]` (e-mail). Persons without civicNo.value are skipped. If a civicNo repeats, the first one is kept.

- UnlockUser.Server/IServices/EduCloudService.cs:21 — modified: return type `Task<Dictionary<string, string>>`
- UnlockUser.Server/IServices/EduCloudService.cs:37-49 — modified: filters + dictionary instead of a `UserViewModel` list

## 2026-12-23 11:05 (EduCloud: GetToken and GetPersonsFromEduCloud)

`GetToken()` sends a GET to `EduCloud:AuthUrl`, takes `access_token` and caches it ("educloud-token") for expires_in minus 60 s. `GetPersonsFromEduCloud()` calls `{EduCloud:BaseUrl}/persons` with the Bearer token. It keeps persons whose `eduPersonPrincipalNames[0]` is not empty, then only `personStatus == "Aktiv"`, and returns DisplayName, IdentityNumber = `civicNo.value` and Email = `eduPersonPrincipalNames[0]`. personStatus is not returned.

- UnlockUser.Server/IServices/EduCloudService.cs:4-5 — added: `using System.Net.Http.Json`, `using System.Text.Json`
- UnlockUser.Server/IServices/EduCloudService.cs:26-52 — added: body of `GetPersonsFromEduCloud()` (request, two filters, mapping, error logging)
- UnlockUser.Server/IServices/EduCloudService.cs:60-96 — added: body of `GetToken()` (cache check, GET request, access_token/expires_in, cache)
- UnlockUser.Server/Models/EduCloudModel.cs:3-29 — added: `EduCloudResponse`, fields in `EduCloudModel`, `EduCloudCivicNo`

## 2026-12-22 16:10 (Draft: all AD students + Settings button)

Draft for comparing students in AD and Google; the comparison itself is left for the user to finish (TODO). Read only, nothing is written to AD.

- UnlockUser.Server/IServices/ADService.cs:261-288 — added `GetStudents()`: all users in OU=Students, with extensionAttribute1 as IdentityNumber
- UnlockUser.Server/Interface/IADService.cs:23 — modified: added `GetStudents()` to the interface
- UnlockUser.Server/Controllers/DevelopController.cs:1 — modified: `using Microsoft.AspNetCore.Authorization`
- UnlockUser.Server/Controllers/DevelopController.cs:113-141 — added `POST api/develop/students/compare` (DevelopTeam only): returns adCount, googleCount, adStudents, googleStudents
- unlockuser.client/src/pages/auth/Settings.jsx:1-51 — modified (was empty): "Jämför" button that calls the endpoint, response goes to the browser console only

## 2026-12-22 14:45 (Spelling of method, class and file names)
Misspelled English names were renamed everywhere they are declared and called: `EncrypteToFile` → `EncryptToFile`, `PContexSessionAccess` → `PContextSessionAccess`, `PathnameReadOnlyOwerwrite` → `PathnameReadOnlyOverwrite`, `StudentsPasswordChenge` → `StudentsPasswordChange`, `UpdatePaswords` → `UpdatePasswords`, `UpdatedProparties` → `UpdatedProperties`, `DeleteCachedMinne` → `DeleteCachedMemory` (Swedish word), `GetDisplayname` → `GetDisplayName`, `DevelopeController` → `DevelopController` (route changes from `api/develope/...` to `api/develop/...`, the client does not call it). `GetEmployesByGroupName` was already renamed by the user. Each changed line is marked `// 2026-12-22 14:45 - renamed (spelling)`.

- UnlockUser.Server/Controllers/DevelopeController.cs → Controllers/DevelopController.cs — renamed file; modified lines 8, 9, 16
- UnlockUser.Server/Models/GruopModel.cs → Models/GroupModel.cs — renamed file
- UnlockUser.Server/FormModels/PermissionFormModel .cs → FormModels/PermissionFormModel.cs — renamed file (extra space removed)
- UnlockUser.Server/Interface/ILocalFileService.cs:6 — modified
- UnlockUser.Server/Interface/IGoogleService.cs:8 — modified
- UnlockUser.Server/Interface/IADService.cs:31 — modified
- UnlockUser.Server/IServices/LocalFileService.cs:56,63,81,261 — modified
- UnlockUser.Server/IServices/ADService.cs:233,282,323,415,424,496,536 — modified
- UnlockUser.Server/IServices/GoogleService.cs:209 — modified
- UnlockUser.Server/IServices/LocalUserService.cs:30,60,61,227 — modified
- UnlockUser.Server/Services/DashboardService.cs:418 — modified
- UnlockUser.Server/Services/TaskScheduleService.cs:47 — modified
- UnlockUser.Server/ViewModels/UserViewModel.cs:19,56 — modified
- UnlockUser.Server/Controllers/AccessController.cs:189,286,303,444,467,577,809 — modified
- UnlockUser.Server/Controllers/ArticleController.cs:116,151,190,229,258 — modified
- UnlockUser.Server/Controllers/CatalogController.cs:295,325,358,390 — modified
- UnlockUser.Server/Controllers/DataController.cs:201,202,306 — modified
- UnlockUser.Server/Controllers/ManualController.cs:70,105,144,173 — modified
- UnlockUser.Server/Controllers/PasswordController.cs:43,60,85,158,159,295,303,315,373,436 — modified
- UnlockUser.Server/Controllers/PermissionsController.cs:58,105 — modified
- UnlockUser.Server/Controllers/TopdeskController.cs:229,298,352,402,443 — modified
- UnlockUser.Server/Controllers/UserController.cs:309 — modified

## 2026-12-22 11:59 (Renew one shared group cache by key)
`POST api/data/renew/cache/by/{key}` handled only personal keys `group:username`; a shared key such as `studenter` did nothing. A key without `:` is now checked against `PermissionsGroups` and only that group is renewed: `studenter` loads only from Google, `personal`/`politiker` only from AD, other cached groups are not touched. Uses the same `cache-groups` lock as the full refresh.

- UnlockUser.Server/Services/DashboardService.cs:34-56 — modified: `CacheUsersByGroup(bool fromDevFile = false, string? onlyGroup = null)`, loads and caches only the requested group
- UnlockUser.Server/Controllers/DataController.cs:265-289 — modified: `RenewStoredByUsernames` renews a single shared group for keys without `:`

## 2026-12-22 11:57 (GoogleService debug code, RequestForm crash without claim)
A debug check with a person's full name was left in `GoogleService.SetUsername`: the variable was not used, and `user.Name.ToString()` would throw for a Google user without a name and stop the whole sync. Removed before pushing. `RequestForm` called `includes` on `undefined` when the token has no `GroupsApplyTo` claim (tokens issued before the deploy).

- UnlockUser.Server/IServices/GoogleService.cs:70-72 — deleted: unused `isNotFound` debug check with a hardcoded name
- unlockuser.client/src/components/forms/RequestForm.jsx:32 — modified: `?? []` for a missing `groupsApplyTo` claim

## 2026-12-22 11:36 (CacheMemory: whitespace text node inside `<tr>`)
A space between `</TableCell>` and a JSX comment rendered a `" "` text node inside `<tr>`, which React reports as a hydration error ("whitespace text nodes cannot be a child of `<tr>`"). The space was removed.

- unlockuser.client/src/pages/auth/CacheMemory.jsx:113 — modified: no space before `{/* ... */}` in the header row
- unlockuser.client/src/pages/auth/CacheMemory.jsx:159 — modified: no space before `{/* ... */}` in the "Inga poster" row

## 2026-12-21 22:31 (PasswordController: DevelopTeam can reset Politiker passwords)
DevelopTeam must always have full access (decided by the user). The Politiker check allowed only UUAdmin and Moderator. DevelopTeam was added, and the parentheses now group the whole Politiker condition (same logic as before).

- UnlockUser.Server/Controllers/PasswordController.cs:197-199 — modified: `!roles.Contains("DevelopTeam")` added to the Politiker condition

## 2026-12-21 22:25 (PasswordController: password reset always failed with "Behörigheter saknas!")
The permission check read the `groups` claim, which the regular login no longer adds (the group names are in `permissions` now), so the list was always empty and every reset was refused. DevelopTeam and UUAdmin now skip the moderators catalog check like ITGroup (decided by the user); before, a user not in `catalogs/moderators` got a `NullReferenceException`. Users not found in AD were never reported, because LINQ `Append` does not change the list.

- UnlockUser.Server/Controllers/PasswordController.cs:179 — modified: `GetClaims(["permissions", "roles", "username"])`
- UnlockUser.Server/Controllers/PasswordController.cs:188 — modified: groups from the `permissions` claim
- UnlockUser.Server/Controllers/PasswordController.cs:204-205 — modified: `ITGroup`, `DevelopTeam`, `UUAdmin` skip the moderators catalog check
- UnlockUser.Server/Controllers/PasswordController.cs:265 — modified: `usersNotFound.Add(...)` instead of `Append`

## 2026-12-21 22:16 (Removed "Groups" config section still read in 8 places)
The `Groups` list in appsettings was replaced by the `PermissionsGroups` dictionary (key = AD security group, value = group name), but 8 places still read `Groups` and got `null`. In `DashboardService.GetGroupsCachedUsers` this threw, so `GET api/data/groups/by/overview/...` returned an empty body for users with open/limited access ("XML Parsing Error: no root element found" in Firefox). All places now use one helper that builds `List<GroupModel>` from `PermissionsGroups` (`Name` = value, `Permission` = key), sorted by name.

- UnlockUser.Server/Extensions/ConfigurationExtension.cs:1-17 — added: `IConfiguration.GetPermissionGroups()`
- UnlockUser.Server/Services/DashboardService.cs:365 — modified: `GetGroupsCachedUsers` uses `GetPermissionGroups()`
- UnlockUser.Server/IServices/LocalUserService.cs:65 — modified: `GetPermissionGroups()`
- UnlockUser.Server/Controllers/AccessController.cs:253 — modified: `GetPermissionGroups()`
- UnlockUser.Server/Controllers/AuthenticationController.cs:120 — modified: `GetPermissionGroups()`
- UnlockUser.Server/Controllers/CatalogController.cs:42,69 — modified: `GetPermissionGroups().Select(s => s.Name)`
- UnlockUser.Server/Controllers/DataController.cs:50 — modified: `GetPermissionGroups()`
- UnlockUser.Server/Controllers/UserController.cs:192 — modified: `GetPermissionGroups()`
- UnlockUser.Server/appsettings.Example.json:32 — modified: section `Groups` renamed to `PermissionsGroups` (JSON has no comments, no date marker)

## 2026-12-21 21:51 (ADService: wrong config key for service account username)
`ResetPassword` read `ADParam:AuthUsername`, but the section is `ADParams`, so the username was empty and resets by UUGroup/UUAdmin/DevelopTeam failed when connecting to AD. Also removed a `using` that was added by the IDE and is not used.

- UnlockUser.Server/IServices/ADService.cs:412 — modified: `ADParam:AuthUsername` → `ADParams:AuthUsername`
- UnlockUser.Server/Controllers/PasswordController.cs:1 — deleted: `using Google.Apis.Admin.Directory.directory_v1.Data;`

## 2026-12-21 21:42 (Header: group links were not sorted)
`groups.sort((a, b) => a - b)` subtracted strings, which gives `NaN`, so the group links kept their original order. They are now sorted alphabetically with `localeCompare` on a copy of the array.

- unlockuser.client/src/components/blocks/Header.jsx:149 — modified: `[...groups].sort((a, b) => a.localeCompare(b)).map(...)`

## 2026-12-21 18:05 (CatalogController.GetModerators: wrong exclusion list, cache mutation)
`moderatorsUsernames` was built from `managers` (copy-paste), so moderators were not excluded from `employees`. `RemoveAll` ran on the list taken from `IMemoryCache`, which removed managers and moderators from the shared cached `"personal"` list. The employees are now filtered with `Where` against one case-insensitive set of manager and moderator usernames, null items are skipped, and the cached list is left unchanged.

- UnlockUser.Server/Controllers/CatalogController.cs:230-249 — modified: exclusion set from `managers` + `moderators`, `Where` filter instead of `RemoveAll`, null check

## 2026-12-21 16:56 (LocalUserService: duplicate group check by Name only)
`GroupModel.Group` from the `Groups` config was read only in the duplicate check, together with `Name`. Only `Name` is used after that, and config names are unique, so the check now compares `Name` only.

- UnlockUser.Server/IServices/LocalUserService.cs:97 — modified: removed `x.Group == group.Group` from `groupAlreadyAdded`
- UnlockUser.Server/Models/GruopModel.cs:5 — deleted: `public string? Group { get; set; }` (2026-12-21 16:57, no longer read anywhere; the user removed `Group` from appsettings.json)
- UnlockUser.Server/appsettings.Example.json:35,40,45 — deleted: `"Group"` keys in the `Groups` array (2026-12-21 17:00)

## 2026-12-21 15:41 (HiddenMenu: missing links and wrong order)
`links.concat(...)` returned a new array that was thrown away, so DevTeam, IT and UUGroup links never appeared in the hidden menu. `sort(s => s.ind)` was not a valid comparator and sorted the imported link arrays in place. The result of `concat` is now assigned back, and the links are sorted by `ind` on a copy.

- unlockuser.client/src/components/menu/HiddenMenu.jsx:32-41 — modified: `links = links.concat(...)` for DevTeamLinks, ITLinks, UUGroupLinks
- unlockuser.client/src/components/menu/HiddenMenu.jsx:68 — modified: `[...links].sort((a, b) => a.ind - b.ind)`

## 2026-12-21 (appsettings template without secrets)
Copy of `appsettings.json` with the secret values removed, so the required settings can be seen without the real keys. `appsettings.json` itself was not changed. The csproj rule `appsettings.*.json` → `CopyToPublishDirectory="Never"` already keeps it out of publish.

- UnlockUser.Server/appsettings.Example.json:1-63 — added: empty `ApiSettings:ApiKey`, `JwtSettings:Key`, `Task:Hash`, `Task:Key`, `Topdesk:Username`, `Topdesk:Password`, `Moderator:Password`; other settings as in appsettings.json

## 2026-12-21 (Access request button: 404 from the requests page)
The button "Lägg upp godkända behörigheter" used a relative path. From `/topdesk/cases/access/requests` it went to `/topdesk/cases/access/requests/access/request/{id}`, which has no route (404). The path is now absolute, so the button works from both `/topdesk/cases` and `/topdesk/cases/access/requests`.

- unlockuser.client/src/pages/auth/Catalog.jsx:296 — modified: `navigate('/topdesk/cases/access/request/{id}')` (absolute path)

## 2026-12-21 (Development: group cache from a local file)
On the local server, loading students (Google) and employees (AD) after every restart was slow. In Development the source data is now saved in a file encrypted with DPAPI (current Windows user) at `Desktop\Jobb\Files\Unlock.bin` (moved there from `%LOCALAPPDATA%\UnlockUser\dev-cache.bin` at the user's request; `Jobb` is not a git repository). The file is outside the project, so it is never published. At login the cache is filled from this file when it is younger than 18 hours. In production nothing changes. AuthenticationController was not changed.

- UnlockUser.Server/Services/DashboardService.cs:4-8 — modified: usings Newtonsoft.Json, System.Security.Cryptography, System.Text
- UnlockUser.Server/Services/DashboardService.cs:20,24 — modified: `IWebHostEnvironment` injected
- UnlockUser.Server/Services/DashboardService.cs:34-47 — modified: `CacheUsersByGroup(bool fromDevFile = false)` reads the dev file / writes it after loading from Google+AD (Development only); the AD call moved up from the employees block
- UnlockUser.Server/Services/DashboardService.cs:101 — modified: `GetCachedGroupsUsers` passes `fromDevFile: _env.IsDevelopment()`
- UnlockUser.Server/Services/DashboardService.cs:444-537 — added: region "Development cache file" (`LoadDevCache`, `ReadDevCacheFile`, `WriteDevCacheFile`, `DevCacheData`); `LoadDevCache` public; `ReadDevCacheFile`, `WriteDevCacheFile`, `DevCacheData` private (used only inside the service); Read/Write also refuse calls outside Development (production) with a warning in the log
- UnlockUser.Server/Controllers/DevelopeController.cs:9,11 — modified: `DashboardService` injected
- UnlockUser.Server/Controllers/DevelopeController.cs:96-110 — added: `GET api/develope/cache/load?date=…&renew=true` (Development only) to load or renew the file manually
- docs/development-cache.md:1-41 — added: documentation of the development cache file (where it is, how it works, how to renew it)

## 2026-12-18 (Access requests menu icon)
The menu item "Behörighetsbegäran" uses `AdminPanelSettings` instead of `HowToReg`, as the user asked.

- unlockuser.client/src/models/Links.jsx:5 — modified: `HowToReg` -> `AdminPanelSettings` in the import
- unlockuser.client/src/models/Links.jsx:18 — modified: `icon: AdminPanelSettings`

## 2026-12-18 (Build fix: FastCheck icon)
`npm run build` failed: `FastCheck` does not exist in `@mui/icons-material`. The menu item "Behörighetsbegäran" now uses `HowToReg` (person with a check mark).

- unlockuser.client/src/models/Links.jsx:5 — modified: `FastCheck` replaced by `HowToReg` in the import
- unlockuser.client/src/models/Links.jsx:18 — modified: `icon: FastCheck` -> `icon: HowToReg` (FactCheck is already used by "Mina behörigheter")

## 2026-12-18 (Access grant page fix)
The grant page never sent the request (`if (data !== null) return;` always returned), sent `manager` instead of `allEmployees`, called a hook after an early return, and its checkboxes could not be unchecked. `PostGrant` received `AccessDecisionFormModel` but did not use it. Roles for GET/POST `access/grant/{id}` did not match the access request list. Now IT can only narrow the scope the manager approved, and both grant endpoints use DevelopTeam, UUGroup, UUAdmin.

- UnlockUser.Server/Controllers/AccessController.cs:102 — modified: GET grant roles DevelopTeam,UUGroup,UUAdmin
- UnlockUser.Server/Controllers/AccessController.cs:235 — modified: POST grant roles DevelopTeam,UUGroup,UUAdmin (ITGroup removed)
- UnlockUser.Server/Controllers/AccessController.cs:276-280 — added: approved scope filtered by the posted form (narrow only)
- unlockuser.client/src/pages/auth/AccessGrant.jsx:52-58 — modified: `allEmployees` bool instead of `manager`; blocking return removed
- unlockuser.client/src/pages/auth/AccessGrant.jsx:67-70 — modified: `notFound` early return moved below `useActionState`
- unlockuser.client/src/pages/auth/AccessGrant.jsx:130, 144, 162 — modified: `checked` -> `defaultChecked`

## 2026-12-18 (Topdesk cases split)
The `topdesk/cases` page showed access request cases together with ordinary cases, and `topdesk/cases/requests` was the same endpoint (all cases, also for ITGroup/KCGroup). Now `cases` returns only cases without `AccessRequestId`, and `cases/requests` returns only cases with `AccessRequestId`, for the roles DevelopTeam, UUGroup and UUAdmin. The requests route now shows the list with `Catalog` instead of `CasePage` (which shows the trail of one case).

- UnlockUser.Server/Controllers/TopdeskController.cs:31-43 — modified: `GetCases()` and new `GetAccessRequestCases()` call the shared private `GetCaseList(bool onlyRequests)`
- UnlockUser.Server/Controllers/TopdeskController.cs:128 — modified: list filtered by `AccessRequestId`
- unlockuser.client/src/routes/AppRoutes.jsx:262-269 — modified: route `cases/access/requests` uses `Catalog` + `loader("topdesk/cases/requests")`, trailing slash removed

## 2026-12-18 11:10
User profile search: the result message was shown twice, `fetchData` was not passed (search through the server crashed), and closing the server message navigated back. A user found through the server comes as `{ user, collections }`, so the name and the group in the result were empty; the user object is now taken out of the answer. The name in the texts falls back to the username, and an empty group is shown as an empty text instead of "null".

- unlockuser.client/src/components/forms/SearchBlock.jsx:1,14-15 — modified: `use` and `FetchContext` imported; deleted: `useNavigate`
- unlockuser.client/src/components/forms/SearchBlock.jsx:23-25 — modified: `replace` handles null
- unlockuser.client/src/components/forms/SearchBlock.jsx:31-43 — modified: `fetchData` from the context instead of props, `showRequest`, `name` with username fallback
- unlockuser.client/src/components/forms/SearchBlock.jsx:106-110 — added: user taken out of `{ user, collections }`
- unlockuser.client/src/components/forms/SearchBlock.jsx:200,209,212 — modified: message once, server message closes without navigating back and is hidden while RequestForm is shown

## 2026-12-18 11:07
User profile: the page crashed with "JSON.parse: expected ',' or '}'". The texts were turned into JSON and back, and the inserted `style="color: red"` broke the JSON. The name and the group are now put into the texts directly. The group in the message is taken from the checked user, because the `checked` state is not updated yet at that moment.

- unlockuser.client/src/components/forms/SearchBlock.jsx:30-36 — modified: messages with the name without JSON
- unlockuser.client/src/components/forms/SearchBlock.jsx:79 — modified: group in the message without JSON

## 2026-12-17 21:23
Access request form: after the form was moved to RequestForm.jsx the project did not compile (the component imported itself) and the form used variables that stayed in RequestAccess.jsx. The state and the logic are now in RequestForm.jsx, so the form works on any page without props. RequestAccess.jsx only shows the text and the form.

- unlockuser.client/src/components/forms/RequestForm.jsx:5,8-9,14-65,94 — modified: groups, state, loading, `onToggle` and `onSubmit` moved here, imports corrected, line break in the open case message; deleted: import of itself, unused imports
- unlockuser.client/src/pages/auth-limited/RequestAccess.jsx:50 — modified: `<RequestForm />` without props; deleted: groups, state and functions that were moved

## 2026-12-17 17:33
Search page: after the form was moved to SearchForm.jsx the results were saved in the form's own state and never shown on the page. The state and the search logic are now only in Home.jsx, and SearchForm.jsx only shows the fields. The loaded accounts are kept in a state instead of a ref, so the form is rendered again when the data is loaded (this also removes the ESLint errors). The group list is shown again, and the chosen school is reset together with the form.

- unlockuser.client/src/pages/auth/Home.jsx:1,50-58,71-100,124,159-261,296-313 — modified: accounts state, `onChange`, `onSubmit` and `useActionState` moved back, props to `SearchForm`
- unlockuser.client/src/components/blocks/SearchForm.jsx:1,20-26,90,112,125 — modified: props instead of own state; deleted: reducer, `waitForCollection`, `onSubmit`, `onChange`

## 2026-12-17 16:33
The logs folder is no longer tracked by Git, because the logs contain usernames and login times. The files stay on disk.

- .gitignore:238-241 — modified: `/UnlockUser.Server/wwwroot/logs/` is ignored
- UnlockUser.Server/wwwroot/logs/ (26 files) — deleted: only from Git tracking, not from disk

## 2026-12-17 16:19
Cache page: refreshing a personal list did nothing, because the group was read as the username (the key is `group:username`). Now the part after the colon is the username, and all personal lists of that user are removed and loaded again, also for managers without groups.

- UnlockUser.Server/Controllers/DataController.cs:246-264 — modified: key parsing and refresh in `RenewStoredByUsernames`

## 2026-12-17 16:17
A signed-in user could get another user's employee list by changing the username in the URL; the username is now taken from the token. Renewing the lists now also removes the manager's own lists (`personal:{username}`, `politiker:{username}`), so former employees disappear also for managers without groups.

- UnlockUser.Server/Controllers/DataController.cs:103-108 — modified: username from the token in `GetGroupsMembers`
- UnlockUser.Server/Services/DashboardService.cs:301-305 — modified: `RemoveStoredByUsername` also removes the manager's lists

## 2026-12-17 16:06
Managers without permission groups now get their own employees in the list. The employees are added to the manager's cached lists `personal:{username}` and `politiker:{username}` after the group loop. The group "overview" returned all users to everyone; now only users with open or limited access get all users, others get only their own lists. An empty `permissions` claim no longer gives a group with an empty name.

- UnlockUser.Server/Services/DashboardService.cs:212 — modified: the `isManager` block (did not compile) is replaced with a call to `AddManagerEmployees`
- UnlockUser.Server/Services/DashboardService.cs:111 — deleted: `roles` and `isManager`, the manager is found in `catalogs/managers` instead
- UnlockUser.Server/Services/DashboardService.cs:233-262 — added: `AddManagerEmployees`
- UnlockUser.Server/Services/DashboardService.cs:272-283 — modified: "overview" in `GetStoredUsersGroup`
- UnlockUser.Server/Services/DashboardService.cs:418 — modified: empty groups are removed in `GetClaimGroupUsername`

## 2026-12-17 14:00
Develop mode login as KC: the KC branch ran only when the one-time key was wrong and issued a token without checking the password. It is removed. KC login now goes through the ordinary check: valid key, correct password and membership of the developer group. The token gets only the roles `KCGroup` and `Impersonating` (password changes are blocked). In the client the password is no longer written to the console, the form keeps its values when no person is selected, and the keys in the list are always unique.

- UnlockUser.Server/Controllers/AuthenticationController.cs:52 — deleted: `LoginAs` call without password check in `LoginDevelopMode`
- UnlockUser.Server/Controllers/AuthenticationController.cs:310-314,323,343-353,369,374,389,398 — modified: KC login in `LoginCore`
- unlockuser.client/src/pages/open/Login.jsx:90-95,166 — modified: check of the selected person, option key; deleted: `console.log`

## 2026-12-17 13:51
Develop mode login: React warned about duplicate keys in the managers list, because the key was `secondary`, which is the office for managers, and several managers share one office. The username is now sent as `Id` and used as the key, for comparing options and as the submitted value (before, the office was submitted instead of the manager's username).

- UnlockUser.Server/Controllers/CatalogController.cs:217,225 — modified: `Id` in the moderators and managers lists
- unlockuser.client/src/pages/open/Login.jsx:162,167,174-175 — modified: `id` instead of `secondary`

## 2026-12-17 10:52
Develop mode login: the list, the radio buttons and the label "Inloggningsmetod" were drawn over each other, because the form had a fixed height of 320px. The form now grows with its content in develop mode; the ordinary login is unchanged. The radio buttons wrote the list into the selected person instead of the list, and the Autocomplete got an object instead of an array; now they switch between Moderators and Managers, and KC hides the list.

- unlockuser.client/src/pages/open/Login.jsx:34,106-121,126,143-147,167-184 — modified: login method state, lists, radio buttons and class names
- unlockuser.client/src/assets/css/login.css:27-44 — added: `.login-wrapper-extended` styles

## 2026-12-07 (16)
Topdesk case list: cases created from an access request before `AccessRequestId` existed are now linked automatically. When the list is loaded, a case without `AccessRequestId` is matched to a request in `catalogs/access-requests` by case number, and the link is saved in `catalogs/cases`. The last access request case gets the new look and the grant button without a new Topdesk case.

- UnlockUser.Server/Controllers/TopdeskController.cs:100-118 — added: linking of old access request cases in `GetCases`

## 2026-12-07 (15)
Topdesk case list: a case created from an access request now looks different from other cases. It has a green left border, a green icon and the title "Behörighetsansökan – ärende nummer …". In the modal it has one button, "Lägg upp godkända behörigheter", that opens the new page `/topdesk/cases/access/:id`. The page shows the requester and only what the manager approved (groups, all employees and/or offices, schools). Its button (`POST api/access/grant/{id}`, DevelopTeam/ITGroup) adds only the approved permissions:
1. the user is added to the AD security group (`Groups:Permission` in config) of each approved group, with the logged IT user's credentials (`PContexAccessCheck`);
2. the approved scope is saved on the user in `catalogs/moderators`, with `Manager` set as in AD, so the next catalog rebuild keeps it;
3. the Topdesk case is closed and removed from `catalogs/cases`;
4. the requester gets an email.

The request saves `GrantedDate`/`GrantedBy`, and a second grant is refused. Cases created before this change have no `AccessRequestId` and are shown as ordinary cases.

- UnlockUser.Server/Controllers/AccessController.cs:24,33 — modified: `IConfiguration` injected
- UnlockUser.Server/Controllers/AccessController.cs:382-566 — added: `GetGrant`, `PostGrant`, `SaveModeratorPermissions`
- UnlockUser.Server/Controllers/AccessController.cs:623 — modified: `AccessRequestId` saved on the case
- UnlockUser.Server/Controllers/AccessController.cs:685-686 — modified: `GrantedDate`, `GrantedBy` in `DecisionView`
- UnlockUser.Server/Controllers/TopdeskController.cs:102,106-107 — modified: own title and `AccessRequestId` in the case list
- UnlockUser.Server/IServices/ADService.cs:252-270 — added: `AddToSecurityGroup`
- UnlockUser.Server/Interface/IADService.cs:26 — modified: `AddToSecurityGroup`
- UnlockUser.Server/Models/AccessRequestModel.cs:48-51 — modified: `GrantedDate`, `GrantedBy`
- UnlockUser.Server/Models/CaseCatalogModel.cs:11 — modified: `AccessRequestId`
- UnlockUser.Server/ViewModels/CaseViewModel.cs:11 — modified: `AccessRequestId`
- unlockuser.client/src/pages/auth/AccessGrant.jsx:1-123 — added: grant page
- unlockuser.client/src/pages/auth/Catalog.jsx:10,211,240-244,293-300 — modified: access case style, icon and button
- unlockuser.client/src/routes/AppRoutes.jsx:31,262-269 — modified: route `cases/access/:id`
- unlockuser.client/src/assets/css/list-view.css:217-222 — modified: `.access-case` style

## 2026-12-07 (14)
Removed the last test overrides in the access decision. The password is now validated against the real manager's account (`ManagerUsername` from the request), and the decision email goes to the real requester.

- UnlockUser.Server/Controllers/AccessController.cs:303 — deleted: `managerUsername = "<test username>"`
- UnlockUser.Server/Controllers/AccessController.cs:341 — deleted: `request.Email = "<test address>"`

## 2026-12-07 (13)
RequestAccess: the group checkboxes are now also disabled while the user has an open Topdesk case or a send is in progress. Each Checkbox had its own `disabled` prop, and that prop overrides the `disabled` of the surrounding `FormControl` fieldset.

- unlockuser.client/src/pages/auth-limited/RequestAccess.jsx:116 — modified: `disabled` also checks `openCase` and `pending`

## 2026-12-07 (12)
RequestAccess: if the user has an approved request whose Topdesk case is still open (status not "Slutförd"/"Stängd"), the page shows a message with the case number and the groups. The form and the send button are disabled. The server refuses a new request in the same situation. If Topdesk can't be reached, the case is treated as open. New endpoint: `GET api/access/case`.

- UnlockUser.Server/Controllers/AccessController.cs:70-90 — added: `GetOpenCase` (`GET api/access/case`)
- UnlockUser.Server/Controllers/AccessController.cs:118-122 — added: open-case check in `PostAccessRequest`
- UnlockUser.Server/Controllers/AccessController.cs:536-570 — added: `OpenCase` helper (status check in Topdesk)
- unlockuser.client/src/pages/auth-limited/RequestAccess.jsx:33,44-47,105,123-133,145 — modified: load the open case, show the message, disable the form and the button

## 2026-12-07 (11)
Removed the test override of the manager's email in the access request. The request email now goes to the real manager from AD.

- UnlockUser.Server/Controllers/AccessController.cs:144 — deleted: `request.ManagerEmail = "<test address>"`

## 2026-12-07 (10)
Access decision page: the offices list for Personal now holds only offices whose division equals the manager's division. The manager's division is saved on the request (`ManagerDivision`). For older requests it is looked up in AD. Office/division pairs of all employees are cached for 12 hours under the new key `access:office-divisions`. The server accepts only offices from the manager's division. If the manager has no division in AD, the list is empty, and only "Alla mina medarbetare" can be chosen.

- UnlockUser.Server/Models/AccessRequestModel.cs:27 — modified: `ManagerDivision`
- UnlockUser.Server/Controllers/AccessController.cs:130-131 — modified: `ManagerDivision` saved with the request
- UnlockUser.Server/Controllers/AccessController.cs:196,238 — modified: offices filtered by the manager's division
- UnlockUser.Server/Controllers/AccessController.cs:483-530 — modified/added: `OfficeNames(division)`, `ManagerDivision`
- unlockuser.client/src/pages/open/AccessDecision.jsx:168 — modified: helper text when no offices are found

## 2026-12-07 (9)
Access decision page: offices for Personal are now chosen from a list, like schools, instead of free text. The list holds the offices of all employees in AD (`GetMembers("Employees")`), cached for 12 hours. The server accepts only offices from that list.

- UnlockUser.Server/Controllers/AccessController.cs:4,23,32 — modified: `IMemoryCache` injected
- UnlockUser.Server/Controllers/AccessController.cs:193-197 — modified: GET returns the offices list when Personal is requested
- UnlockUser.Server/Controllers/AccessController.cs:235-241 — modified: offices checked against the AD list
- UnlockUser.Server/Controllers/AccessController.cs:449,471 — modified: `DecisionView` returns `offices`
- UnlockUser.Server/Controllers/AccessController.cs:483-496 — added: `OfficeNames`
- unlockuser.client/src/pages/open/AccessDecision.jsx:157-170 — modified: offices Autocomplete with options, no free text

## 2026-12-07 (8)
Access decision page: Personal and Studenter are unchecked at the start. If the manager checks Personal, two more fields appear: a checkbox "Godkänn för alla mina medarbetare" and a field where the manager types office names (several, Enter after each). At least one of them is required. If Studenter is checked, a multi-select shows all schools from `catalogs/schools`, and at least one is required. The chosen scope is saved on the request and sent as lists in the Topdesk case and in the requester's email. Schools are checked against the catalog on the server.

- UnlockUser.Server/FormModels/AccessDecisionFormModel.cs:11-17 — modified: `AllEmployees`, `Offices`, `Schools`
- UnlockUser.Server/Models/AccessRequestModel.cs:41-45 — modified: `ApprovedAllEmployees`, `ApprovedOffices`, `ApprovedSchools`
- UnlockUser.Server/Controllers/AccessController.cs:187-191 — modified: GET returns the school list when Studenter is requested
- UnlockUser.Server/Controllers/AccessController.cs:224-243,285-289 — modified: scope validation and saving
- UnlockUser.Server/Controllers/AccessController.cs:315,368 — modified: scope in the requester's email and in the Topdesk case
- UnlockUser.Server/Controllers/AccessController.cs:440-495 — modified/added: `DecisionView` with schools, `SchoolNames`, `ScopeHtml`
- unlockuser.client/src/pages/open/AccessDecision.jsx:6,27-33,43-47,57-67,121-125,143-187,210 — modified: unchecked start, nested fields for Personal/Studenter, scope in the request and in the decided view

## 2026-12-07 (7)
The manager's decision page moved from server-rendered HTML to a React page, `/access/decision/:id`. The route is in OpenRoutes and also in AppRoutes and UnauthorizedAppRoutes, so the link works when the manager is already logged in. The manager can approve or reject each requested group separately; unchecked groups are rejected. Approving requires the manager's password, validated with `_provider.LoginCheck`. The username is taken from the request (`ManagerUsername`), not from the form. Rejecting everything needs no password. After 5 wrong passwords the request is locked, and a locked request no longer blocks a new one. The Topdesk case contains only the approved groups. The requester's email lists the approved and the rejected groups. `HtmlPage` was removed.

- UnlockUser.Server/Controllers/AccessController.cs:35 — added: `MaxFailedAttempts`
- UnlockUser.Server/Controllers/AccessController.cs:54,107,329 — modified/added: `IsWaiting` (locked requests are not waiting)
- UnlockUser.Server/Controllers/AccessController.cs:127,138 — modified: `ManagerUsername` saved; email link → `/access/decision/{id}`
- UnlockUser.Server/Controllers/AccessController.cs:173-314 — modified: `GetDecision` (JSON) and `PostDecision` (JSON body, per-group decision, password check, attempt counter)
- UnlockUser.Server/Controllers/AccessController.cs:336,348 — modified: Topdesk case uses only the approved groups
- UnlockUser.Server/Controllers/AccessController.cs:404-426 — added: `Warning`, `DecisionView`; deleted: `HtmlPage`
- UnlockUser.Server/Models/AccessRequestModel.cs:26,35-39 — modified: `ManagerUsername`, `ApprovedGroups`, `RejectedGroups`, `FailedAttempts`
- UnlockUser.Server/FormModels/AccessDecisionFormModel.cs:1-11 — added
- unlockuser.client/src/pages/open/AccessDecision.jsx:1-170 — added: decision page
- unlockuser.client/src/routes/AccessDecisionRoutes.jsx:1-37 — added: shared route `/access/decision/:id`
- unlockuser.client/src/routes/OpenRoutes.jsx:15,48 — modified
- unlockuser.client/src/routes/AppRoutes.jsx:40,292 — modified
- unlockuser.client/src/routes/UnauthorizedAppRoutes.jsx:16,35 — modified

## 2026-12-07 (6)
Access request: a group the user has already requested (still waiting for the manager's decision) can not be requested again. The new endpoint `GET api/access/pending` returns the user's waiting groups. On the RequestAccess page these checkboxes are checked, disabled and marked "(ansökan skickad, väntar på chefens beslut)". After a successful send, the sent groups are disabled at once. If all groups are waiting, the send button is disabled and an info text is shown.

- UnlockUser.Server/Controllers/AccessController.cs:39-66 — added: `GetPendingGroups` (`GET api/access/pending`)
- unlockuser.client/src/pages/auth-limited/RequestAccess.jsx:2,29,34-45,49,56-62,111-114,121-123,133 — modified: load waiting groups, disable their checkboxes, update after send, disable the button when everything is waiting

## 2026-12-07 (5)
Access request: checkboxes replace the radio buttons, so the user can request one or several groups (Personal, Studenter) at once. The client sends `{ groups: [...] }`. The server stores the list (`Groups`) and shows it comma-separated (`GroupsText`) in emails, on the decision page and in the Topdesk case. The duplicate check refuses only groups that already have a waiting request.

- unlockuser.client/src/pages/auth-limited/RequestAccess.jsx:5,28,33-43,62,81-95,107 — modified: Checkbox/FormGroup instead of Radio/RadioGroup, `selected` array, `groups` list in the request
- UnlockUser.Server/FormModels/AccessRequestFormModel.cs:8-11 — modified: `Group` → `List<string> Groups`
- UnlockUser.Server/Models/AccessRequestModel.cs:8-14 — modified: `Group` → `List<string> Groups` + `GroupsText`
- UnlockUser.Server/Controllers/AccessController.cs:46-51,75-84,89,131,223,228,267,279,324 — modified: group validation, duplicate check, emails, case and details use the list

## 2026-12-07 (4)
Backend for the RequestAccess page. A user without permissions posts `{ group }` (Personal/Studenter) to `api/access/request`. The manager (from the `Manager` claim, looked up in AD) gets an email with a link and the requester gets a copy. The link opens a server-rendered page, `GET api/access/decision/{id}`, with "Godkänn"/"Avslå" buttons. The page needs no login: the random id is the key, and GET changes nothing because mail scanners open links. `POST api/access/decision/{id}` saves the decision. On approval it creates a Topdesk case for the IT department (also saved to `catalogs/cases`). The requester gets an email with the decision in both cases. Requests are stored in the encrypted file `catalogs/access-requests` and expire after 30 days. Emails go through the new `SendSystemMail` (SMTP without user credentials), because the manager is not logged in. The code was first written in RequestController; at the user's request it was moved to the new AccessController, and RequestController was restored to its original empty content.

- UnlockUser.Server/Controllers/AccessController.cs:1-348 — added: access request, decision page and decision endpoints
- UnlockUser.Server/Models/AccessRequestModel.cs:1-28 — added: stored access request
- UnlockUser.Server/FormModels/AccessRequestFormModel.cs:1-11 — added: request form model
- UnlockUser.Server/IServices/LocalMailService.cs:120-154 — added: `SendSystemMail`
- UnlockUser.Server/Interface/ILocalMailService.cs:7 — modified: `SendSystemMail` added to the interface

## 2026-12-07 (3)
RequestAccess: the short paragraph about the manager was replaced with a numbered "Så här går det till" list explaining the process: the manager gets an email about the sender and the request, approval creates a case for the IT department, which then sets up the access, and the user gets a copy of the request and an email with the manager's decision.

- unlockuser.client/src/pages/auth-limited/RequestAccess.jsx:49-67 — modified: paragraph replaced with the step list

## 2026-12-07 (2)
RequestAccess page for a logged-in user without permissions: Swedish welcome text that explains the request goes to their manager (name taken from the `Manager` claim), a radio choice between "Personal" and "Studenter", and a "Skicka ansökan" button that posts `{ group }` to `api/access/request`. The backend endpoint does not exist yet.

- unlockuser.client/src/pages/auth-limited/RequestAccess.jsx:1-90 — modified: placeholder replaced with welcome text, group choice and submit form

## 2026-12-07
Fixed `TypeError: ... is not iterable` at AppRoutes.jsx:290. `SessionRoutes` was exported as a plain object but spread (`...SessionRoutes`) into route arrays. It is now an array. LimitedAuthRoutes imported a non-existent named export `SessionRoutes` from AppRoutes (`undefined`); it now imports the default export from SessionRoutes.jsx.

- unlockuser.client/src/routes/SessionRoutes.jsx:14-43 — modified: route object wrapped in an array
- unlockuser.client/src/routes/LimitedAuthRoutes.jsx:15 — modified: import `SessionRoutes` from `./SessionRoutes` (default export)

## 2026-12-04 19:44
The "Osynlig för beställare" checkbox (`name="invisible"`, passed as a child of FormGeneralModel in CasePage) was never sent to the server, because only `checkbox.name` was read from the form data. Now every checked checkbox in the form that is not already in `data` is sent as `true`, so `invisible` reaches `CaseTrailFormModel.Invisible`.

- unlockuser.client/src/components/forms/FormGeneralModel.jsx:37-43 — added: loop over FormData that sets checked child checkboxes to `true`

## 2026-12-04 15:44
Case history entries with `invisibleForCaller = true` are now marked: orange (`--color-warning`) left border and timeline dot, a light orange background and an "Osynlig för beställare" badge in the meta row. Also corrected the form.css line range in the 15:39 entry.

- unlockuser.client/src/pages/auth/CasePage.jsx:25-31 — modified: `trail-item-hidden` class and the badge for `item.invisibleForCaller`
- unlockuser.client/src/assets/css/form.css:253-283 — added: `.trail-meta` flex layout, `.trail-item-hidden`, `.trail-badge`
- changelog/ChangeByClaude.md — modified: form.css line range in the 15:39 entry (166-257 → 166-251)

## 2026-12-04 15:39
The case history ("Historik") on CasePage was a plain unstyled list that showed only `primary`. Each entry is now a timeline card: a green left border and dot on a vertical line, `secondary` (operator and date) as small gray meta text, and `primary` as the body with line breaks kept. The header shows the number of entries. The width matches the reply form (max 1350px).

- unlockuser.client/src/pages/auth/CasePage.jsx:20-32 — modified: new trail markup with `item.secondary` and `item.primary`, key from `item.id`
- unlockuser.client/src/assets/css/form.css:166-251 — added: `.trail*` timeline styles

## 2026-12-03 21:42
FormPage (route `/topdesk/cases/reply/:id`) was an empty placeholder. It is now a reply form for a Topdesk case, built like FormManual/FormEmail: TabPanel with the case number, a title field (3–50 characters), the Editor, a "Stänga även ärendet i Topdesk" checkbox, FormButtons with confirmation, an error/warning Message and ModalSuccess (goes back to `/topdesk/cases`). It posts `{ number, title, text, close }` to `topdesk/case/reply/{id}`. That server endpoint does not exist yet.

- unlockuser.client/src/pages/auth/FormPage.jsx:1-106 — modified: the placeholder is replaced by the reply form

## 2026-11-24 14:10
Cache page: each row now has a remove button. It asks for confirmation (check/cancel) in the row, then calls the new endpoint `DELETE api/data/cache/{key}` (DevelopTeam only) and reloads the list. The server matches the key by its string value, as listed by `cache/keys`.

- UnlockUser.Server/Controllers/DataController.cs:164-181 — added: `RemoveCacheKey` endpoint `cache/{key}` in a new DELETE region
- unlockuser.client/src/pages/auth/CacheMemory.jsx:2,6,18 — modified: imports `use`, `DeleteOutline`, `Check`, `Close`, `FetchContext`
- unlockuser.client/src/pages/auth/CacheMemory.jsx:31-41 — added: `confirmKey` state and `onRemove`
- unlockuser.client/src/pages/auth/CacheMemory.jsx:84 — added: error message from the remove request
- unlockuser.client/src/pages/auth/CacheMemory.jsx:105 — added: actions column header
- unlockuser.client/src/pages/auth/CacheMemory.jsx:114-135 — added: remove button with confirmation in each row
- unlockuser.client/src/pages/auth/CacheMemory.jsx:140 — modified: `colSpan` 3 → 4

## 2026-11-24 13:46
GoogleService cached the Google student list under its own key `students`, while DashboardService stores the same list as `studenter`. Both keys now use `studenter`, so there is only one cache entry for students.

- UnlockUser.Server/IServices/GoogleService.cs:24 — modified: reads the cache key `studenter` instead of `students`
- UnlockUser.Server/IServices/GoogleService.cs:113 — modified: writes the cache key `studenter` instead of `students`

## 2026-11-24 12:20
New page "Cacheminne" for DevelopTeam. It shows what is stored in the server's IMemoryCache, using the existing endpoint `api/data/cache/keys`. The page has statistics cards (entries, hits, misses, hit rate), a key search, a table with key, type and item count, and a refresh button. The menu link was added by the user (`Storage` icon). Claude's duplicate link was removed again.

- unlockuser.client/src/pages/auth/CacheMemory.jsx:1-112 — added: the cache page
- unlockuser.client/src/routes/AppRoutes.jsx:26 — modified: imports `CacheMemory`
- unlockuser.client/src/routes/AppRoutes.jsx:253-260 — added: route `/catalog/cache` with loader `data/cache/keys`

## 2026-11-24 12:01
Hidden menu: the DevelopTeam menu and its links now have their own design (dark links area, amber dashed links, "Develop team" title). The menu also slides out slowly when it is closed, instead of disappearing at once. Closing goes through a `closing` state: HiddenMenu plays the swing-out animation (0.6s) and then calls `onClosed`, which unmounts it. Also fixed: a crash on `access.develop` when `access` is null, the develop button's active class (it checked `openMenu`), page scroll lock and close-on-navigation now also apply to the develop menu, and a stray `"` in the link class name.

- unlockuser.client/src/components/menu/HiddenMenu.jsx:1,4 — modified: imports `useEffect`, `Construction`
- unlockuser.client/src/components/menu/HiddenMenu.jsx:24-27 — added: `closeAnimationMs` constant
- unlockuser.client/src/components/menu/HiddenMenu.jsx:29 — modified: new props `closing`, `onClosed`
- unlockuser.client/src/components/menu/HiddenMenu.jsx:36-43 — added: timer that calls `onClosed` after the closing animation
- unlockuser.client/src/components/menu/HiddenMenu.jsx:58-63 — modified: background fade-out and menu classes `closing` / `hidden-menu-dev`
- unlockuser.client/src/components/menu/HiddenMenu.jsx:74-78 — added: "Develop team" title
- unlockuser.client/src/components/menu/HiddenMenu.jsx:91 — modified: `hm-link-dev` class for DevelopTeam links, removed stray `"`
- unlockuser.client/src/components/blocks/Header.jsx:1 — modified: imports `useCallback`
- unlockuser.client/src/components/blocks/Header.jsx:26 — added: `closingMenu` state
- unlockuser.client/src/components/blocks/Header.jsx:69-106 — modified: `menuIsOpen`, animated close on navigation, scroll lock for both menus, `closeMenu`, `toggleMenu`, `handleOpenMenu` as `useCallback`
- unlockuser.client/src/components/blocks/Header.jsx:170-198 — modified: `access?.develop`, develop button active class, toggle buttons use `toggleMenu`, HiddenMenu gets `closing`/`onClose`/`onClosed`
- unlockuser.client/src/assets/css/hidden-menu.css:95-169 — added: `.hidden-menu.closing` swing-out animation and the develop team menu styles

## 2026-11-24 10:57
Enabled memory cache statistics (`TrackStatistics = true`), so `MemoryCache.GetCurrentStatistics()` returns entry count, hits and misses (for the cache inspection endpoint the user is adding to DataController). `MemoryCache.Keys` works without this setting.

- UnlockUser.Server/Program.cs:165 — modified: `AddMemoryCache(options => options.TrackStatistics = true)`

## 2026-11-24 10:26
Permissions page ("Mina behörigheter"): added a refresh button that calls `POST api/data/renew/stored/by/username` to renew the cached user lists according to the current permissions, then reloads the page data (`useRevalidator`). Shows a spinner while running and a success/error message. `HttpContext.Session.Remove("session-data")` was kept in the controller (not moved to `RemoveStoredByUsername`): the service method can be called for another username, and a service cannot clear another user's session.

- unlockuser.client/src/pages/auth/Permissions.jsx:1-6 — modified: imports (`use`, `useRevalidator`, `Refresh`, `IconButton`, `Tooltip`, `CircularProgress`)
- unlockuser.client/src/pages/auth/Permissions.jsx:17 — added: `FetchContext` import
- unlockuser.client/src/pages/auth/Permissions.jsx:24-35 — added: `onRenew`, `renewing`
- unlockuser.client/src/pages/auth/Permissions.jsx:40-54 — modified: `TabPanel` with the refresh button, success/error messages

## 2026-11-24 10:30
Fixed the new `POST api/data/renew/stored/by/username` endpoint (written by the user) and its helper:
- `RemoveStoredByUsername` removed a cache entry only when the list was not empty. An empty cached list was never renewed, because `GetOrCreateAsync` in `StoreUsersByGroup` returns an existing entry as is. Now the entry is always removed.
- The endpoint waits for an already running refresh for the same user (lock) before renewing; otherwise `StoreUsersByGroup` skipped the work and the endpoint still answered 200.
- The endpoint clears `session-data` (schools/groups built from the user's permissions).
- Errors are returned via `_helpService.Error(ex)` instead of the raw exception message.

- UnlockUser.Server/Controllers/DataController.cs:181-190 — added: wait for running refresh, clear `session-data`
- UnlockUser.Server/Controllers/DataController.cs:199 — modified: `BadRequest(await _helpService.Error(ex))`
- UnlockUser.Server/Services/DashboardService.cs:256 — modified: always remove the user's group cache entry

## 2026-11-24 10:10
Removed the unused `POST api/data/update/stored` endpoint. Nothing in the client or server called it; `StoreUsersByGroup` is called directly on login (AuthenticationController) and in UserController. The endpoint also ran `StoreUsersByGroup()` in `Task.Run` without parameters, so it read claims from an `HttpContext` that may already be gone and did nothing.

- UnlockUser.Server/Controllers/DataController.cs:138-145 — deleted: `UpdateStoredData` (`update/stored`); line 138 now holds a comment about the removal

## 2026-11-23 22:04
LocalUserService cleanup (not related to the duplicate users in search):
1. `DirectorySearcher` and `SearchResultCollection` are now disposed (`using`) — AD resources leaked on every `RenewUsersCachedList` run.
2. Removed debug code with a hard-coded username (`check` / `"710224lind"`).
3. Removed `politicians.Clear()` in the Politiker branch — it cleared the outer, already saved list and had no effect on the moderator's permissions.
4. Removed the extra `.Distinct()` after `OrderBy` when copying saved permissions; a null list is now treated as empty (`?? []`) instead of throwing.
5. `GetUserFromFile` compares the username case-insensitively.

- UnlockUser.Server/IServices/LocalUserService.cs:22-34 — modified: `using` for `DirectorySearcher` / `SearchResultCollection`
- UnlockUser.Server/IServices/LocalUserService.cs:151-155 (old) — deleted: debug `check` block
- UnlockUser.Server/IServices/LocalUserService.cs:160-166 — modified: removed extra `.Distinct()`, null-safe lists
- UnlockUser.Server/IServices/LocalUserService.cs:190-193 — modified: removed `politicians.Clear()` (comment only)
- UnlockUser.Server/IServices/LocalUserService.cs:235 — modified: case-insensitive username comparison

## 2026-11-23 21:30
Fixed the `*.*` search shortcut in Home. `parseInt` returns `NaN` (type "number") for text, `parsedKey !== NaN` is always true, so `*.*an` did `slice(0, NaN)` = empty list; the `typeof parsedKey === "string"` branch could never run and also had the typo `toLowercase()`. Now: `*.*10` = first 10 accounts, `*.*an` = accounts whose display name starts with "an".

- unlockuser.client/src/pages/auth/Home.jsx:235-244 — modified: `*.*` number / name-prefix handling

## 2026-11-20 13:40
Fixed: Overview showed "saknar behörighet…" (noPermission) for users who do have password-management permissions. Users found in the group cache (`GetGroupsCachedUsers`, filled from AD/Google) have no `Permissions` — those are stored only in `catalogs/moderators`. `GetUserByUsername` now loads the permissions from the file for a cached user (on a copy, the cached object is shared). Also fixed the `collections = []` check: with `Permissions == null` it never matched, so the full user list of all groups was sent to the client for every profile.

- UnlockUser.Server/Controllers/UserController.cs:119-127 — modified: load permissions from `catalogs/moderators` for cached users, use a copy of the cached user, fixed the empty-permissions check for `collections`

## 2026-11-20 13:22
Fixed: Overview showed the wrong message (e.g. the "noPermission" warning for an admin). `useState` computed the initial message only once, and the same Overview instance is reused when another user is opened, so the previous user's message stayed. The local state (message, checked, matched, search value) is now reset when the viewed user changes, and `onReset` uses the correct initial message (info / noPermission) instead of always `info`.
Also fixed typos: server group names "Politeker"/"Stundeter" (did not match "Politiker"/"Studenter" used by the client checks), the "Arebtesplats" label, and removed a debug `console.log`.

- unlockuser.client/src/pages/auth/Overview.jsx:74-75 — modified: `initialMessage` used as the initial state
- unlockuser.client/src/pages/auth/Overview.jsx:98-106 — added: `useEffect` that resets the local state when the viewed user changes
- unlockuser.client/src/pages/auth/Overview.jsx:146 — deleted: debug `console.log` in `handleChecked`
- unlockuser.client/src/pages/auth/Overview.jsx:169 — modified: `onReset` uses `initialMessage`
- unlockuser.client/src/pages/auth/Overview.jsx:331 — modified: "Arebtesplats" → "Arbetsplats"
- UnlockUser.Server/Controllers/UserController.cs:167 — modified: "Politeker" → "Politiker"
- UnlockUser.Server/Controllers/UserController.cs:172 — modified: "Stundeter" → "Studenter"

## 2026-11-20 13:10
Fixed React warning "Each child in a list should have a unique key prop" in Overview. The `profileFields.map` returned a short fragment `<>…</>` without a key; the `key` was on the inner `ListItem`, where React does not use it. Replaced with `<Fragment key={label}>`.

- unlockuser.client/src/pages/auth/Overview.jsx:1 — modified: imported `Fragment`
- unlockuser.client/src/pages/auth/Overview.jsx:232 — modified: `<>` → `<Fragment key={label}>`; removed `key` from `ListItem`
- unlockuser.client/src/pages/auth/Overview.jsx:259 — modified: `</>` → `</Fragment>`

## 2026-11-11 14:03
Editor: font-family dropdown + scrollable dropdowns.
- The "Typsnitt" toolbar button is now a dropdown (Standard, Calibri, Arial, Segoe UI, Verdana, Tahoma, Georgia, Times New Roman, Courier New). It sets the font on the selected text, or on the whole text when nothing is selected. `execCommand("fontName")` creates `<font face>`; the face is moved to `style="font-family: … !important"` (needed because index.css sets `font-family !important` on div/p/span/h1–h6/li), inner elements get `font-family: inherit !important`. "Standard" = reset.
- The "Standardtypsnitt" reset button is kept as a separate button (user request).
- All editor dropdowns: max-height 200px with vertical scroll; `flex-wrap: nowrap`, otherwise a column flex with max-height wraps into new columns instead of scrolling.

- unlockuser.client/src/components/forms/Editor.jsx:8 — modified: imported `FontDownloadOff` icon
- unlockuser.client/src/components/forms/Editor.jsx:48-51 — added: `standardFont`, `fonts`
- unlockuser.client/src/components/forms/Editor.jsx:73 — modified: `fontFamily` button is a dropdown (`models: fonts`)
- unlockuser.client/src/components/forms/Editor.jsx:74 — added: `resetFontFamily` button
- unlockuser.client/src/components/forms/Editor.jsx:283-327 — added: `applyFontFamily`
- unlockuser.client/src/components/forms/Editor.jsx:619-626 — modified: `fonts` / `resetFontFamily` cases in `handleChange` (replaced the 13:59 `fontFamily` case)
- unlockuser.client/src/components/forms/Editor.jsx:803 — modified: `editor-dropdown-fonts` class for the font dropdown
- unlockuser.client/src/components/forms/Editor.jsx:812-818 — added: font names shown in their own font
- unlockuser.client/src/assets/css/editor.css:131-135 — added: dropdown `max-height: 200px`, `overflow-y: auto`
- unlockuser.client/src/assets/css/editor.css:141 — modified: dropdown `flex-wrap: nowrap`
- unlockuser.client/src/assets/css/editor.css:144-148 — added: dropdown items `flex-shrink: 0`
- unlockuser.client/src/assets/css/editor.css:156-169 — added: `.editor-dropdown-fonts` styles

## 2026-11-11 13:59
Editor: added a "Standardtypsnitt" toolbar button that removes the inline `font-family` (and `<font face>`) so the standard font is used — for the selected text (and its parent elements), or for the whole text when nothing is selected. Undoable.

- unlockuser.client/src/components/forms/Editor.jsx:8 — modified: imported `FontDownload` icon
- unlockuser.client/src/components/forms/Editor.jsx:69 — added: `fontFamily` toolbar button
- unlockuser.client/src/components/forms/Editor.jsx:275-311 — added: `resetFontFamily`
- unlockuser.client/src/components/forms/Editor.jsx:567-569 — added: `fontFamily` case in `handleChange`

## 2026-11-11 13:57
Fixed: a heading (h1–h6) made from pasted text stayed 14px. `applyHeading` copied the block's inline `style` (e.g. `font-size:14px;font-weight:400` from Teams/Outlook), which overrode the heading size. Font styles are now removed from the heading and its child elements; other styles (e.g. `text-align`) are kept.

- unlockuser.client/src/components/forms/Editor.jsx:146-157 — added: `headingStyleProps`, `clearFontStyles`
- unlockuser.client/src/components/forms/Editor.jsx:338 — added: `clearFontStyles(heading)` call in `applyHeading`

## 2026-11-11 13:50
Editor: added Undo/Redo ("back action") and fixed the h1–h6 headings.
- Undo/Redo: the editor keeps its own history of html snapshots (max 100), because programmatic DOM changes (font size, alignment, images, "clear") break the browser's built-in undo. Typing in a row (<800 ms) is merged into one step. Toolbar buttons + Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z.
- Headings: `execCommand("formatBlock")` did not work, replaced with `applyHeading`, which changes the block around the cursor (or wraps the selection / the current line) into h1–h6; choosing the same heading again turns it back into `<p>`.
- Toolbar buttons now call `preventDefault()` on mousedown, so the editor keeps the focus and the selection when a toolbar/dropdown button is clicked.

- unlockuser.client/src/components/forms/Editor.jsx:8 — modified: imported `Undo`, `Redo` icons
- unlockuser.client/src/components/forms/Editor.jsx:59-62 — added: undo/redo toolbar buttons
- unlockuser.client/src/components/forms/Editor.jsx:131-144 — added: history constants, `lineBreakTags`, `headingBlockSelector`, `isLineBreak`
- unlockuser.client/src/components/forms/Editor.jsx:172-175 — added: `refHistory`
- unlockuser.client/src/components/forms/Editor.jsx:183 — modified: history reset when `defaultValue` loads
- unlockuser.client/src/components/forms/Editor.jsx:188-191 — modified: `syncValue(merge)` records a history step
- unlockuser.client/src/components/forms/Editor.jsx:194-328 — added: `recordHistory`, `restoreHistory`, `placeCaret`, `onKeyDown`, `applyHeading`
- unlockuser.client/src/components/forms/Editor.jsx:365 — modified: history reset in `saveItem`
- unlockuser.client/src/components/forms/Editor.jsx:368-369 — modified: `onChange` merges typing steps
- unlockuser.client/src/components/forms/Editor.jsx:506 — modified: headings use `applyHeading` instead of `execCommand("formatBlock")`
- unlockuser.client/src/components/forms/Editor.jsx:508-515 — added: `undo` / `redo` cases
- unlockuser.client/src/components/forms/Editor.jsx:522 — modified: "remove" uses `syncValue()` (undoable)
- unlockuser.client/src/components/forms/Editor.jsx:685 — added: `onMouseDown` preventDefault on toolbar buttons
- unlockuser.client/src/components/forms/Editor.jsx:744 — added: `onKeyDown` on the editor

## 2026-11-11
Fixed: the success modal never opened after editing a manual/article. The modal was rendered only when `success && !item`, but on the edit route (`edit/:id`) `item` always comes from the loader, so the condition was always false. The modal now depends on `success` only.

- unlockuser.client/src/pages/auth/FormManual.jsx:124 — modified: removed `!item` from the `ModalSuccess` condition

## 2026-11-09 21:19
Fixed: the "Kontrollera inloggning" tooltip was still shown after the check had run. MUI `Tooltip` has no `disabled` prop, so `disabled={isChecked}` did not hide it. The title is now an empty string when `isChecked` is true, which makes MUI not render the tooltip.

- unlockuser.client/src/components/forms/Form.jsx:312 — modified: `title` is empty when `isChecked`
- unlockuser.client/src/components/forms/Form.jsx:318 — deleted: `disabled={isChecked}` on `Tooltip`

## 2026-11-09 13:33
Fixed: the "Testa inloggning" Send button did not send the typed password. `checkLogin` read `e.target.value`, but on click `e.target` is the button or its icon, so the password was an empty string (no request) or the event object itself. The password is now read from the input through a ref, for both click and Enter. Also removed a `console.log` that printed the plain-text password.

- unlockuser.client/src/pages/auth/Overview.jsx:1 — modified: added `useRef` import
- unlockuser.client/src/pages/auth/Overview.jsx:80 — added: `passwordRef`
- unlockuser.client/src/pages/auth/Overview.jsx:89-94 — modified: `checkLogin` reads the password from `passwordRef`; deleted password `console.log`
- unlockuser.client/src/pages/auth/Overview.jsx:333 — added: `inputRef={passwordRef}` on the password field
- unlockuser.client/src/pages/auth/Overview.jsx:346 — modified: Enter handler calls `checkLogin()`

## 2026-10-28 (3)
Fixed: a manually typed password was rejected with "Lösenords längd måste bli minst …". `inputProps.form: { autoComplete: 'off' }` rendered `form="[object Object]"` on the `<input>`, detaching the inputs from the form, so they were missing from `FormData`. Generated passwords still worked only through the `?? password` state fallback. Replaced with `autoComplete: "new-password"`. Also removed a debug `console.log`.

- unlockuser.client/src/components/forms/Form.jsx:192 — deleted: `console.log(_password?.length)`
- unlockuser.client/src/components/forms/Form.jsx:325-330 — modified: `inputProps` without `form` attribute, `autoComplete: "new-password"`

## 2026-10-28 (2)
Fixed: password fields were never emptied on Reset. `RESET_FORM_TOTAL` did not clear `password` (used as the inputs' `defaultValue`) nor `isChanged`, so the remounted inputs got the old generated password back. Also `isCleaned` used `getMilliseconds()` (0–999), which can repeat and then the `key` does not change; replaced with `Date.now()`.

- unlockuser.client/src/components/forms/Form.jsx:58 — modified: reset clears `password`, `isChanged`; `isCleaned: Date.now()`

## 2026-10-28
Fixed: a manually typed password could not be submitted in Form. The submit button was disabled by `!isChanged`, and `isChanged` was only set by the "PASSWORD" action (password generator). Typing only set `dirty`, so the button stayed disabled. The button is now enabled when the password was either generated or typed.

- unlockuser.client/src/components/forms/Form.jsx:357 — modified: `FormButtons` `disabled={!isChanged && !dirty}`

## 2026-10-26 15:47
Fixed ESLint error `react-hooks/set-state-in-effect` in EmployeeView: `onChange("search")` (which calls `setDropDownItems`) ran synchronously inside `useEffect`. Replaced with the "adjust state during render" pattern (compare `search` with stored `prevSearch`), same as the existing `sourceChanged` block.

- unlockuser.client/src/pages/auth/EmployeeView.jsx:27 — deleted: unused `useEffect` import
- unlockuser.client/src/pages/auth/EmployeeView.jsx:253-260 — modified: `useEffect` replaced by `prevSearch` state check during render

## 2026-10-23 20:40
Adapted EmployeeView to `permissions.employees` being a plain `string[]` of usernames (was `{ username, moderators }[]`). Employees are now saved via the moderators catalog (server `PutModeratorsPermissions` reads `model.Employees` only under the "moderators" name), and the Topdesk case sends `employees` to match `CaseCatalogModel.Employees`.

- unlockuser.client/src/pages/auth/EmployeeView.jsx:35-41 — deleted: `normalizedEmployees` helper (object comparison no longer needed)
- unlockuser.client/src/pages/auth/EmployeeView.jsx:104-114 — modified: `onChange` adds username strings to `approved.employees` / `caseEmployees`
- unlockuser.client/src/pages/auth/EmployeeView.jsx:128-139 — modified: `onDelete` removes username strings, single code path
- unlockuser.client/src/pages/auth/EmployeeView.jsx:163-172 — modified: submit sends `employees` inside the "moderators" update
- unlockuser.client/src/pages/auth/EmployeeView.jsx:210 — modified: `employeesChanged` compares sorted string arrays
- unlockuser.client/src/pages/auth/EmployeeView.jsx:215-219 — modified: `employeesToView` null-safe `includes`
- unlockuser.client/src/pages/auth/EmployeeView.jsx:312 — modified: `checked` uses `includes` and `svl`
- unlockuser.client/src/pages/auth/EmployeeView.jsx:323 — modified: `onDelete` call without `"username"` key
- unlockuser.client/src/pages/auth/EmployeeView.jsx:467 — modified: case modal prop `employees`

## 2026-10-23 12:35
Fixed `setSearch` updaters in UsersLayout: arrow functions with `{ ... }` body returned `undefined` (the braces were a block with a label, not an object), so `search` became `undefined`. Now they return a merged object. Also completed the half-typed `color={sear}` on the workplace icon.

- unlockuser.client/src/layouts/UsersLayout.jsx:93 — modified: `handleSearch` merges `value` into previous state
- unlockuser.client/src/layouts/UsersLayout.jsx:140-143 — modified: workplace button toggles `work` in previous state; icon color reflects `search.work`

## 2026-10-19 17:07
Fixed the logout loaders: `signout` was `async`, so `signout(...)` returned a Promise instead of a loader function, and the plain `loader: signout` received the router args as `api` (`authentication/[object Object]`). The server-side `await Logout()` and the redirect to the develop-mode link were already done by the user.

- unlockuser.client/src/pages/auth/Logout.jsx:16 — modified: `signout` is a plain (non-async) loader factory
- unlockuser.client/src/routes/AppRoutes.jsx:270 — modified: `loader: signout()`

## 2026-10-19 17:00
Added a "Logga ut (develop mode)" link to the hidden menu, visible only to DevelopTeam (filtered by the `Roles` claim; ITGroup sees every `access` link, so a separate `developer` flag was needed).

- unlockuser.client/src/models/Links.jsx:6 — modified: imported `DeveloperMode` icon
- unlockuser.client/src/models/Links.jsx:24 — added: develop-mode logout link (`/session/logout/dm`)
- unlockuser.client/src/components/menu/HiddenMenu.jsx:15 — added: `DecodedClaims` import
- unlockuser.client/src/components/menu/HiddenMenu.jsx:30 — added: `developer` flag from the `Roles` claim
- unlockuser.client/src/components/menu/HiddenMenu.jsx:59 — modified: links with `developer: true` are hidden from non-developers

## 2026-10-19 14:51
Develop-mode login fixes. Closed a hole where the public `POST /api/authentication` honored `ModeratorUsername`, letting any user with valid AD credentials sign in as any moderator; the swap now only happens via `LoginDevelopMode` (valid one-time `auth_key`) and only for members of "Azure-Utvecklare Test". Develop-mode tokens get the `Impersonating` role/claim (blocks password changes) and are logged. Fixed `LoginDevelopMode` checking `login_key` instead of `auth_key`. On the client, the Autocomplete submitted the moderator's display name; the username (`secondary`) is now submitted via a hidden input.

- UnlockUser.Server/Controllers/AuthenticationController.cs:38-45 — modified: `Login` delegates to new private `LoginCore(model, developMode)`
- UnlockUser.Server/Controllers/AuthenticationController.cs:60-75 — modified: moderator swap only in develop mode + developer group check; `model.Username` is no longer overwritten
- UnlockUser.Server/Controllers/AuthenticationController.cs:121 — modified: dashboard cache stored for the impersonated user
- UnlockUser.Server/Controllers/AuthenticationController.cs:132-140 — added: `Impersonating` role/claim and log entry
- UnlockUser.Server/Controllers/AuthenticationController.cs:172-181 — modified: `LoginDevelopMode` uses `auth_key`, calls `LoginCore(model, true)`, removes the key after a successful login
- unlockuser.client/src/pages/open/Login.jsx:27 — added: `moderator` state
- unlockuser.client/src/pages/open/Login.jsx:120-139 — modified: controlled Autocomplete + hidden `moderator` input with `secondary`

## 2026-10-19 14:01
Added an MUI Autocomplete for moderators on the login page (develop mode): the list shows `primary`, selecting an option puts its `secondary` into `username`. Also fixed the develop-mode URL template (`{id}` → `${id}`) and the route parameter syntax (`{id}` → `:id`), which prevented the mode from working.

- unlockuser.client/src/pages/open/Login.jsx:5 — modified: imported `Autocomplete`
- unlockuser.client/src/pages/open/Login.jsx:71 — modified: template string uses `${id}` / `${username}`
- unlockuser.client/src/pages/open/Login.jsx:119-133 — added: moderator Autocomplete
- unlockuser.client/src/routes/OpenRoutes.jsx:33 — modified: route path `login/develop/mode/:id`

## 2026-10-16 11:20
Data files must stay in wwwroot: set `LocalFiles:DataPath` to `wwwroot` explicitly and made relative values resolve against the content root (absolute paths still work, since `Path.Combine` keeps an absolute second argument).

- UnlockUser.Server/appsettings.json:43 — modified: `DataPath` set to `"wwwroot"`
- UnlockUser.Server/IServices/LocalFileService.cs:21 — modified: `_dataRootPath` resolves the configured path via `Path.Combine(env.ContentRootPath, ...)`

## 2026-10-16 11:02
Made the folder for encrypted data files (catalogs/, services/) configurable via `LocalFiles:DataPath`, so on the server the data can live outside the deployed site folder and is not affected by deploys or lost folder permissions (fix for "Access to the path ...approved-employees.txt...tmp is denied"). An empty value keeps the old behavior (wwwroot).

- UnlockUser.Server/IServices/LocalFileService.cs:16-22 — added: `_dataRootPath` field read from `LocalFiles:DataPath`, falls back to wwwroot
- UnlockUser.Server/IServices/LocalFileService.cs:27 — modified: `GetEncryptedFile` reads from `_dataRootPath`
- UnlockUser.Server/IServices/LocalFileService.cs:222 — modified: `PathnameReadOnlyOwerwrite` builds the directory from `_dataRootPath`
- UnlockUser.Server/IServices/LocalFileService.cs:257 — modified: `SaveEncryptedData` fallback directory is `_dataRootPath`
- UnlockUser.Server/appsettings.json:41-45 — added: `LocalFiles:DataPath` setting (empty by default)

## 2026-10-15 11:55
Fixed the broken scroll-lock line in the header menu: `getElementById("#root")` returned null (id has no `#`) and `toggleClass` is a jQuery method, not DOM — it threw on every menu close. Replaced it with an effect that syncs the `hide-overflow` class on `#root` with the `open` state, so it also works when the menu is opened via the nav button, closed by an outside click or by navigation.

- unlockuser.client/src/components/blocks/Header.jsx:72-77 — added: `useEffect` on `[open]` that toggles `hide-overflow` on `#root` via `classList.toggle`
- unlockuser.client/src/components/blocks/Header.jsx:84 (old line 77) — deleted: `document.getElementById("#root").toggleClass("hide-overflow")`

## 2026-10-13 14:57
Completed the unfinished checkbox toggle handler in the password form (missing else-branch of the ternary caused a syntax error) and wired it to the service checkboxes.

- unlockuser.client/src/components/forms/Form.jsx:219-229 — modified: finished `onCheckboxChange` (adds the value when it is not selected), renamed from `onCheckBoxChange` to match the call site
- unlockuser.client/src/components/forms/Form.jsx:364 — modified: Checkbox `onChange` now passes the service name instead of the event
