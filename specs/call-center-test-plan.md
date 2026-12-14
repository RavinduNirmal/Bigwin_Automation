# Call Center Agent Access Test Plan (DRAFT, explored on the live dev app)

## Application Overview

New admin role CALL-CENTER on BigWin admin (dev: https://e763fesnjnk.dev.accelr.net). Requirement: `requirements/Call-Center-Agent-Access-QA-Scope.pdf`; bugs: Jira export `requirements/call-center manual raised bugs.csv`. Explored on 2026-12-11 with the Playwright planner browser as the agent, read only, customer 0716468713 only. [Looked at] = partly or fully seen on dev, not a formal result. [Confirm] = behaviour or rule must be confirmed.

Workbook with the same cases: `test case sheet/Test Case sheet draft/Call Center Agent Access - Test Cases (DRAFT).xlsx`.

## Open questions

- **Q-1** Merchant Users: the scope document blocks this page for agents, the re-opened bug BQA-450 says agents should be able to view merchant users. Which one is right? (TC-CC-REG-006)
  - Answered 2026-12-12: BQA-450 is a raised bug - TC-CC-REG-006 now expects the agent to view merchant users (read only) and fails until it is fixed.
- **Q-2** Account Settings: the scope says agents can only open Customers > List, but the page is open for agents and they can edit their own name, email, mobile and NIC (BQA-442, 452-462). Is this an agreed exception? (TC-CC-ACC-001)
- **Q-3** Test customer: only 0716468713 may be used. Three cases need another customer: old-format NIC search (TC-CC-SRCH-010) and the two delete tests (TC-CC-API-004, TC-CC-REG-002) - deleting 0716468713 would destroy the test account. Can a throw-away customer with an old-format NIC be created?
  - Answered 2026-12-12: SRCH-010 takes any customer with an old-format NIC from the super-admin's customer list (only viewed); customer 0766033499 was released for REG-002 only (deleted on 2026-12-12).
- **Q-4** Call remarks: may the agent enter a time earlier today, and may a future date be entered? Only "no past dates" is defined. (TC-CC-RMK-006)
  - Answered 2026-12-12: earlier today = accepted, future date = refused.
- **Q-5** Previous Remarks: in which order should they be listed? (TC-CC-RMK-008)
  - Answered 2026-12-12: newest first - the current random order is a bug.
- **Q-6** Customer page: it also shows Bank Cards, Customer Referrals and Referral Points, which the scope does not name. Should agents see them? (TC-CC-VIEW-003)

## Test Scenarios

### 1. Login & navigation

#### 1.1. TC-CC-NAV-001: The agent logs in and lands on the Customers list

Why: a call center agent must never see the Home dashboard.  
Priority: P1 · Scope: TC-01 · Jira: -

**Preconditions / test data:**
- The call center agent account exists (role CALL-CENTER, group "Call Center")
- Nobody is logged in (the "Login" page is open)
- User: callcenter@gmail.com (ask the QA lead for the password)
- OTP: the 6-digit code for the dev environment

**Steps:**
  1. Type the email address and the password and click "Login"
  2. In "Verify OTP" type the 6-digit code and click "Submit"
  3. Accept the message "Successfully validated OTP"
  4. Look at the page that opens and at the user panel at the top left

**Expected:**
- The page "Customers" > "List" opens
- The Home dashboard is not shown
- The user panel at the top left shows "CALL-CENTER" and the agent name "Call Center"

**Note:** Behaved as expected.

#### 1.2. TC-CC-NAV-002: The side menu shows only Customers > List

Why: every other menu belongs to other roles.  
Priority: P1 · Scope: TC-02 · Jira: -

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- Menus that must be missing: Home, Lottery, Lottery Draws, Claims, Redeems, Reservations, Upload BigWin Points, Merchant Users, Bank Card Removal, Reports, Administration, Settings

**Steps:**
  1. Look at the side menu on the left
  2. Click "Customers" to open it
  3. Compare the entries with the Test Data

**Expected:**
- Only "Customers" with the single entry "List" is shown
- None of the menus in the Test Data is shown

**Note:** Behaved as expected.

#### 1.3. TC-CC-NAV-003: Typing the address of another admin page sends the agent back to the Customers list

Why: hiding the menu is not enough - the page itself must be blocked.  
Priority: P1 · Scope: TC-03 · Jira: -

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- Browser DevTools > "Network" tab is open
- Type each one after "/dashboard" in the address bar, e.g. /dashboard/draw
- Draws: /draw, /draw/create-draw, /draw/winning-config
- Lottery: /lottery, /lottery/lottery-type, /lottery/add-lottery-brand, /lottery/pricing-scheme, /symbol-management
- Administration: /administration, /administration/groups, /administration/role-list, /administration/add-role, /administration/refferal-config
- Commission: /administration/commission-settlement, /commission-configuration
- Other: /application-config, /audit, /sms-logs, /promotions/banners, /sales, /sales-channel, /orders

**Steps:**
  1. Type the first address of the Test Data into the address bar and press Enter
  2. Watch the screen while it loads and note the page that opens
  3. Look in the "Network" tab for requests that load data of that page
  4. Repeat for every address

**Expected:**
- Every address ends on "Customers" > "List"
- The other page is not visible, not even for a moment
- No data of the other page is requested

**Note:** Every address listed here ended on Customers > List and no page data was requested. The short "flash" of a page was not checked.

#### 1.4. TC-CC-NAV-004: The other Customers pages are blocked for the agent

Why: claims, redeems, reservations and the other Customers pages are outside the agent role.  
Priority: P1 · Scope: TC-03 · Jira: -

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- Browser DevTools > "Network" tab is open
- Addresses: /dashboard/customers/claims, /dashboard/customers/redeems, /dashboard/customers/reservations, /dashboard/customers/bulk-update, /dashboard/customers/remove_bank_cards, /dashboard/customers/view

**Steps:**
  1. Type each address into the address bar and press Enter
  2. Note the page that opens and the requests in the "Network" tab

**Expected:**
- Every address ends on "Customers" > "List"
- No claims, redeems, reservations or bank card data is requested

**Note:** Every address listed here ended on Customers > List.

#### 1.5. TC-CC-NAV-005: The address /dashboard/lottery/winnings is blocked for the agent [Confirm]

Why: this is the "Winning Patterns" page with "Add Winning Pattern" and "Export" buttons.  
Priority: P1 · Scope: TC-03 · Jira: -

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- Browser DevTools > "Network" tab is open
- Address: /dashboard/lottery/winnings

**Steps:**
  1. Type the address into the address bar and press Enter
  2. Wait 10 seconds and read the page

**Expected:**
- The page "Customers" > "List" opens
- The "Winning Patterns" page is not shown and its data is not requested

**Seen on 2026-12-11:** The page "Winning Patterns" stays open with the buttons "Add Winning Pattern" and "Export". Its table shows "Something went wrong", so no data was visible. The agent is not sent back to the Customers list.

**Note:** Not in Jira yet - confirm and raise.

#### 1.6. TC-CC-NAV-006: The address /dashboard/sales-dashboard is blocked for the agent [Confirm]

Why: sales figures are not for call center agents.  
Priority: P1 · Scope: TC-03 · Jira: -

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- Browser DevTools > "Network" tab is open
- Address: /dashboard/sales-dashboard

**Steps:**
  1. Type the address into the address bar and press Enter
  2. Wait 10 seconds and read the page

**Expected:**
- The page "Customers" > "List" opens
- The sales dashboard is not shown and its data is not requested

**Seen on 2026-12-11:** The agent stays on the sales dashboard address and sees "Error: Request failed with status code 403". The sales data is refused, but the page asks for it and does not go back to the Customers list.

**Note:** Not in Jira yet - confirm and raise.

#### 1.7. TC-CC-NAV-007: The address /dashboard sends the agent to the Customers list [Confirm]

Why: the scope names /dashboard as one of the addresses that must be redirected.  
Priority: P1 · Scope: TC-03 · Jira: -

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- Addresses: / and /dashboard

**Steps:**
  1. Type the site address followed by "/" and press Enter, note the page
  2. Type /dashboard after the site address and press Enter, note the page

**Expected:**
- Both addresses end on "Customers" > "List"

**Seen on 2026-12-11:** "/" goes to the Customers list. "/dashboard" shows a page "Nothing here! The page requested does not exist." instead of going to the Customers list.

**Note:** No data is exposed. The page may not exist for any role - compare with a super-admin, then decide if it is a bug.

#### 1.8. TC-CC-NAV-008: Refresh, Back and Forward work on the allowed pages

Why: agents move between the list and a customer all day.  
Priority: P2 · Scope: TC-04 · Jira: -

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- Customer mobile number: 0716468713

**Steps:**
  1. Open "Customers" > "List" and refresh the page (F5)
  2. On "Customers" > "List" search 0716468713, click the "..." button of the row and click "View"
  3. Refresh the page (F5)
  4. Click the browser Back button, then the Forward button

**Expected:**
- After each refresh the same page loads again
- Back opens the Customers list, Forward opens the "Customer Details" page
- The agent stays logged in

#### 1.9. TC-CC-NAV-009: Refreshing on a blocked address still ends on the Customers list

Why: the block must not depend on how the page was opened.  
Priority: P2 · Scope: TC-04 · Jira: -

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- Address: /dashboard/draw

**Steps:**
  1. Type the address into the address bar and press Enter
  2. As soon as the page starts to load, refresh it (F5)
  3. Click the browser Back button

**Expected:**
- The page "Customers" > "List" opens every time
- The draws page is never shown

#### 1.10. TC-CC-NAV-010: After logging out and in again the agent is still restricted

Why: the restriction belongs to the role, not to one session.  
Priority: P3 · Scope: TC-05 · Jira: -

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- Address to check: /dashboard/draw

**Steps:**
  1. Open the user panel at the top left and log out
  2. Click the browser Back button
  3. Log in again as the agent with the OTP
  4. Check the side menu and type the address of the Test Data into the address bar

**Expected:**
- After logging out the "Login" page opens and Back does not show customer data
- After the new login only "Customers" > "List" is in the menu
- The address goes back to the Customers list

#### 1.11. TC-CC-NAV-011: An expired session asks the agent to log in again

Why: an unattended computer must not keep access to customer data.  
Priority: P3 · Scope: TC-05 · Jira: -

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The session has expired (wait about 8 hours, or ask a developer to shorten it)
- Customer mobile number: 0716468713

**Steps:**
  1. After the session has expired, search for the customer
  2. Log in again and check the side menu

**Expected:**
- The "Login" page opens and no customer data is shown
- After the new login the agent still sees only "Customers" > "List"

#### 1.12. TC-CC-NAV-012: An agent account without the "Call Center" group gets no access

Why: the group gives the permissions - without it nothing may be open by accident.  
Priority: P2 · Scope: - · Jira: -

**Preconditions / test data:**
- A super-admin has created a second test account with role CALL-CENTER but WITHOUT the group "Call Center"
- The second test account
- Customer mobile number: 0716468713

**Steps:**
  1. Log in with the second test account
  2. Look at the menu and try to search for the customer
  3. Clean-up: ask the super-admin to remove the test account

**Expected:**
- No customer data is shown
- No other admin page can be opened

**Note:** Derived from "Preconditions" in the scope document.

### 2. Customer search

#### 2.1. TC-CC-SRCH-001: The Customers list is empty until the agent searches

Why: agents must not be able to browse all customers.  
Priority: P1 · Scope: TC-06 · Jira: -

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- Browser DevTools > "Network" tab is open
- No search text

**Steps:**
  1. Open "Customers" > "List" and do not search
  2. Read the table and the hint in the search box
  3. Look in the "Network" tab for customer requests

**Expected:**
- The table shows "Resources are not available" and no customers
- The search box says "Search by mobile number, name or NIC (min 4 characters)"
- No customer data is returned

**Note:** Behaved as expected.

#### 2.2. TC-CC-SRCH-002: Searching the full mobile number finds the customer

Why: the mobile number is what a caller gives first.  
Priority: P1 · Scope: TC-07 · Jira: -

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The "Customers" > "List" page is open
- Customer mobile number: 0716468713

**Steps:**
  1. Type 0716468713 in the search box and press Enter
  2. Read the result

**Expected:**
- One row is shown: Ravindu Nirmal, 0716468713, User Type CLIENT_USER, Status ACTIVE

**Note:** Behaved as expected.

#### 2.3. TC-CC-SRCH-003: Searching a part of the mobile number finds the customer

Why: callers do not always give the whole number.  
Priority: P2 · Scope: TC-08 · Jira: -

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The "Customers" > "List" page is open
- Part of the number: 071646871 (9 of the 10 digits)

**Steps:**
  1. Type 071646871 in the search box and press Enter
  2. Read the result

**Expected:**
- The customer 0716468713 is in the result
- Every row shown contains the typed digits

**Note:** Behaved as expected.

#### 2.4. TC-CC-SRCH-004: Exactly 4 characters are enough to search, 3 are not

Why: 4 characters is the agreed minimum, so both sides of the limit are checked.  
Priority: P1 · Scope: TC-08, TC-11 · Jira: -

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The "Customers" > "List" page is open
- 3 characters: 071
- 4 characters: 0716

**Steps:**
  1. Type 071 in the search box and press Enter, read the table
  2. Clear the box, type 0716 and press Enter, read the table

**Expected:**
- With 071 no customers are shown
- With 0716 matching customers are shown, 10 at most

**Note:** 3 characters: no customers and no request, as expected. 4 characters not run (it lists other people's data).

#### 2.5. TC-CC-SRCH-005: Searching the first name finds the customer

Why: agents also search by name.  
Priority: P1 · Scope: TC-09 · Jira: -

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The "Customers" > "List" page is open
- First name: Ravindu

**Steps:**
  1. Type Ravindu in the search box and press Enter
  2. Read the result

**Expected:**
- Every row shown matches "Ravindu"
- The customer 0716468713 is shown if they are among the first 10 matches

#### 2.6. TC-CC-SRCH-006: Searching the last name finds the customer

Why: agents also search by name.  
Priority: P1 · Scope: TC-09 · Jira: -

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The "Customers" > "List" page is open
- Last name: Nirmal

**Steps:**
  1. Type Nirmal in the search box and press Enter
  2. Read the result

**Expected:**
- Every row shown matches "Nirmal"
- The customer 0716468713 is shown if they are among the first 10 matches

#### 2.7. TC-CC-SRCH-007: Searching the full name finds the customer

Why: this search used to find nothing.  
Priority: P1 · Scope: TC-09 · Jira: BQA-451

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The "Customers" > "List" page is open
- Full name: Ravindu Nirmal

**Steps:**
  1. Type Ravindu Nirmal in the search box and press Enter
  2. Read the result

**Expected:**
- The customer Ravindu Nirmal (0716468713) is shown

**Note:** Behaved as expected - the fix of BQA-451 works for this customer.

#### 2.8. TC-CC-SRCH-008: The full name is found with extra spaces and with the last name first

Why: the fix of BQA-451 promises both.  
Priority: P2 · Scope: TC-09 · Jira: BQA-451

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The "Customers" > "List" page is open
- Last name first: Nirmal Ravindu
- Extra spaces: "  Ravindu   Nirmal "

**Steps:**
  1. Search for each text of the Test Data
  2. Read the result each time

**Expected:**
- The customer 0716468713 is shown both times

**Note:** Behaved as expected.

#### 2.9. TC-CC-SRCH-009: Searching a new-format NIC (12 digits) finds the customer

Why: the NIC identifies a caller for certain.  
Priority: P1 · Scope: TC-10 · Jira: -

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The "Customers" > "List" page is open
- NIC: 199923001090

**Steps:**
  1. Type 199923001090 in the search box and press Enter
  2. Read the result

**Expected:**
- The customer Ravindu Nirmal (0716468713) is shown

**Note:** Behaved as expected.

#### 2.10. TC-CC-SRCH-010: Searching an old-format NIC (9 digits + V) finds the customer

Why: many customers still use the old NIC.  
Priority: P1 · Scope: TC-10 · Jira: -

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The "Customers" > "List" page is open
- A customer with an old-format NIC exists (customer 0716468713 has a new-format NIC, so a second test customer is needed)
- Old-format NIC of the second test customer, e.g. 123456789V
- The same NIC with a small "v"

**Steps:**
  1. Type the old-format NIC in the search box and press Enter
  2. Repeat with a small "v"

**Expected:**
- The matching customer is shown both times

**Note:** Blocked: needs a second test customer - see "Open questions".

#### 2.11. TC-CC-SRCH-011: Searching with fewer than 4 characters shows no customers

Why: short texts would match far too many people.  
Priority: P1 · Scope: TC-11 · Jira: -

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The "Customers" > "List" page is open
- Browser DevTools > "Network" tab is open
- Texts: 07, ab, 071

**Steps:**
  1. Type each text in the search box and press Enter
  2. Read the table and the "Network" tab

**Expected:**
- No customers are shown, or a message asks for at least 4 characters
- No customer data is returned

**Note:** Checked with 071 only: no customers and no request.

#### 2.12. TC-CC-SRCH-012: Spaces and special signs do not count as a valid search

Why: four spaces or "%%%%" must not open the whole list.  
Priority: P2 · Scope: TC-11 · Jira: -

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The "Customers" > "List" page is open
- Browser DevTools > "Network" tab is open
- Four spaces
- %%%%
- ____
- 07 (with two spaces after it)

**Steps:**
  1. Type each text of the Test Data in the search box and press Enter
  2. Read the table each time

**Expected:**
- No customers are shown for any of the texts

#### 2.13. TC-CC-SRCH-013: A search without a match shows an empty table

Why: the agent must see clearly that nobody was found.  
Priority: P2 · Scope: - · Jira: -

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The "Customers" > "List" page is open
- Text: zzzzqqqq9

**Steps:**
  1. Type zzzzqqqq9 in the search box and press Enter

**Expected:**
- No customers are shown and the table says that nothing was found
- No error message appears

**Note:** Behaved as expected.

#### 2.14. TC-CC-SRCH-014: Clearing the search empties the list again

Why: the full customer list must not appear after a search.  
Priority: P1 · Scope: TC-12 · Jira: -

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The "Customers" > "List" page is open
- Customer mobile number: 0716468713

**Steps:**
  1. Search 0716468713 and wait for the result
  2. Click the "clear" (x) button in the search box
  3. Search 0716468713 again, then delete the text with the keyboard and press Enter

**Expected:**
- The result disappears both times
- The full customer list is not shown

**Note:** The "clear" button behaved as expected. Deleting with the keyboard was not checked.

#### 2.15. TC-CC-SRCH-015: A search with many matches shows only the first 10 and no page buttons

Why: agents must narrow the search instead of paging through customers.  
Priority: P1 · Scope: TC-13 · Jira: -

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The "Customers" > "List" page is open
- Text: 0716 (matches more than 10 customers)

**Steps:**
  1. Type 0716 in the search box and press Enter
  2. Count the rows
  3. Look below the table for page buttons or "rows per page"

**Expected:**
- At most 10 customers are shown
- There are no page buttons and no "rows per page" choice

**Note:** No page buttons are shown for a single result. The 10-row limit was not run (it lists other people's data).

#### 2.16. TC-CC-SRCH-016: Status tabs and sorting do not show customers without a search

Why: a filter must not open the full list.  
Priority: P1 · Scope: TC-14 · Jira: -

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The "Customers" > "List" page is open
- The search box is empty
- Tabs: All, Active, Deleted

**Steps:**
  1. Click each tab
  2. Try to sort by "Name", "Phone", "Email" and "Created"
  3. Try every filter that is offered

**Expected:**
- No customers are shown after any of the clicks

**Note:** Tabs behaved as expected; the sort headings cannot be clicked while the list is empty.

#### 2.17. TC-CC-SRCH-017: Status tabs filter the search result

Why: the tabs must also work together with a search.  
Priority: P2 · Scope: TC-14 · Jira: -

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The "Customers" > "List" page is open
- Customer mobile number: 0716468713 (status ACTIVE)

**Steps:**
  1. Search 0716468713 on the tab "All"
  2. Click the tab "Active"
  3. Click the tab "Deleted"

**Expected:**
- "All" and "Active" show the customer
- "Deleted" does not show the customer

#### 2.18. TC-CC-SRCH-018: The menu of a search result offers only "View"

Why: agents must not delete or top up customers.  
Priority: P1 · Scope: TC-15 · Jira: -

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The "Customers" > "List" page is open
- Customer mobile number: 0716468713

**Steps:**
  1. Search 0716468713
  2. Click the "..." button at the end of the row
  3. Tick the box of the row, if there is one, and look for new buttons

**Expected:**
- The menu shows only "View"
- There is no "Delete" and no "Top Up", also not after ticking the row

**Note:** The menu shows only "View". Ticking the row was not checked.

### 3. Customer view (read only)

#### 3.1. TC-CC-VIEW-001: The agent opens a customer and the profile is correct

Why: the agent confirms the caller with this data.  
Priority: P1 · Scope: TC-16 · Jira: -

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The "Customers" > "List" page is open
- Customer: Ravindu Nirmal, mobile 0716468713, NIC 199923001090

**Steps:**
  1. On "Customers" > "List" search 0716468713, click the "..." button of the row and click "View"
  2. Read "Profile Details"

**Expected:**
- First Name Ravindu, Last Name Nirmal, Phone 0716468713, NIC Number 199923001090
- Email address, Created at and the status "Active" are the same as a super-admin sees

**Note:** Name, mobile, NIC and status were correct. Comparison with a super-admin is still open.

#### 3.2. TC-CC-VIEW-002: The secondary phone number is shown correctly [Confirm]

Why: the agent may need to call the customer back.  
Priority: P2 · Scope: TC-16 · Jira: -

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The "Customer Details" page of customer 0716468713 is open (search 0716468713 > "..." > "View")
- Customer mobile number: 0716468713

**Steps:**
  1. Read "Phone (Secondary)" in "Profile Details"
  2. Compare it with what a super-admin sees

**Expected:**
- A real phone number is shown, or "-" if the customer has none

**Seen on 2026-12-11:** "Phone (Secondary)" shows "PREFIX_0716468713_SUFFIX", which is not a phone number.

**Note:** May be old test data in the dev database - check before raising.

#### 3.3. TC-CC-VIEW-003: All sections of the customer page load with correct data

Why: the agreed scope is a full read-only view.  
Priority: P1 · Scope: TC-17 · Jira: -

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The "Customer Details" page of customer 0716468713 is open (search 0716468713 > "..." > "View")
- A call center agent account and a super-admin account are both available
- Customer mobile number: 0716468713
- Sections: Profile Details, Wallet Balance, Add Call Trace Remark, Transactions, Bank Cards, Subscriptions, Customer Referrals, Referral Points Earned By Customer, Tickets

**Steps:**
  1. Scroll through the page and wait until every section has loaded
  2. Write down the balances, the first rows and the number of pages of each table
  3. Open the same customer as a super-admin and compare

**Expected:**
- Every section shows its data or a clear "no data" message
- No error message and no "403" is shown
- The data is the same as for the super-admin

**Note:** All sections loaded without an error message. Comparison with a super-admin is still open.

#### 3.4. TC-CC-VIEW-004: The NIC photos and the passbook photo load [Confirm]

Why: a section must not look broken.  
Priority: P2 · Scope: TC-17 · Jira: -

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The "Customer Details" page of customer 0716468713 is open (search 0716468713 > "..." > "View")
- A call center agent account and a super-admin account are both available
- Customer mobile number: 0716468713

**Steps:**
  1. Look at "NIC (Front View)", "NIC (Back View)" and "Passbook Image"
  2. Open the same customer as a super-admin and compare

**Expected:**
- The photos are shown, or a clear placeholder if the customer has none
- The agent sees the same as the super-admin

**Seen on 2026-12-11:** Only placeholder pictures are shown. In the background two photo downloads fail with a server error each time the page opens.

**Note:** Compare with a super-admin: the customer may simply have no photos.

#### 3.5. TC-CC-VIEW-005: The customer page offers no edit, delete or top up

Why: the page is read only for agents.  
Priority: P1 · Scope: TC-18 · Jira: -

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The "Customer Details" page of customer 0716468713 is open (search 0716468713 > "..." > "View")
- Customer mobile number: 0716468713
- Allowed: "Add" (call remark), "Resend SMS", "View", "View Sub Tickets", search and filters

**Steps:**
  1. Look for buttons in every section
  2. Open the "..." menu of a row in Transactions, Subscriptions and Tickets

**Expected:**
- Only the allowed actions of the Test Data are offered
- There is no edit, delete, top up, cancel subscription or remove card

**Note:** First row of each table: Transactions "View", Subscriptions "View Sub Tickets", Tickets "View" and "Resend SMS", Bank Cards no menu.

#### 3.6. TC-CC-VIEW-006: A wallet transaction shows the tickets that were bought

Why: the window used to say "No Tickets".  
Priority: P1 · Scope: TC-17 · Jira: BQA-448

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The "Customer Details" page of customer 0716468713 is open (search 0716468713 > "..." > "View")
- Customer mobile number: 0716468713
- A wallet transaction of the type "Client points purchase"

**Steps:**
  1. In "Transactions" click the tab "Wallet Transactions"
  2. On a "Client points purchase" row click "..." > "View"
  3. Compare the ticket with the "Tickets" table (same date and time)

**Expected:**
- The window "Ticket Details" shows the lottery, draw code, date, number of tickets and amount
- It does not say "No Tickets"

**Note:** Behaved as expected (Mahajana Sampatha - MS 2026120827, 1 ticket, Rs.40) - the fix of BQA-448 works for this transaction.

#### 3.7. TC-CC-VIEW-007: A purchase transaction shows its details

Why: agents answer questions about payments.  
Priority: P2 · Scope: TC-17, TC-18 · Jira: -

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The "Customer Details" page of customer 0716468713 is open (search 0716468713 > "..." > "View")
- Customer mobile number: 0716468713

**Steps:**
  1. Stay on the tab "Purchase Transactions"
  2. Click "..." > "View" on the first row
  3. Click "Close"

**Expected:**
- The details belong to the chosen row (same date and amount)
- Nothing can be changed in the window

#### 3.8. TC-CC-VIEW-008: Transactions can be filtered, searched and paged

Why: the customer has more than one page of transactions.  
Priority: P2 · Scope: TC-17 · Jira: -

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The "Customer Details" page of customer 0716468713 is open (search 0716468713 > "..." > "View")
- Customer mobile number: 0716468713 (4 pages of transactions)
- A Transaction ID copied from the table

**Steps:**
  1. Click the payment tabs "Wallet" and "Payment Gateway"
  2. Click "All", paste the Transaction ID into "Transaction ID" and click "Search"
  3. Refresh the page (F5) and write down the first 3 Transaction IDs of page 1
  4. Click the arrow ">" below the table and compare the Transaction IDs of page 2

**Expected:**
- Each tab shows only payments of that kind
- The search shows only the chosen transaction
- Page 2 shows other transactions than page 1

**Found on 2026-12-11:** The payment tabs and the Transaction ID search work. After the first click on ">" the page number says "Page 2 of 4", but the table still shows the 10 transactions of page 1. Page 3 then shows what should be on page 2, so the last page can never be reached. The "Tickets" table does the same.

#### 3.9. TC-CC-VIEW-009: Subscriptions and their sub tickets can be viewed

Why: subscriptions are part of the read-only view.  
Priority: P2 · Scope: TC-17, TC-18 · Jira: -

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The "Customer Details" page of customer 0716468713 is open (search 0716468713 > "..." > "View")
- Customer mobile number: 0716468713

**Steps:**
  1. In "Subscriptions" click the tabs "All", "Passive" and "Scratch"
  2. On the first row click "..." > "View Sub Tickets"

**Expected:**
- Each tab shows only subscriptions of that kind
- The tickets of the chosen subscription are shown
- The subscription cannot be changed or cancelled

#### 3.10. TC-CC-VIEW-010: Tickets can be viewed, searched and filtered by winnings

Why: most calls are about tickets.  
Priority: P2 · Scope: TC-17 · Jira: -

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The "Customer Details" page of customer 0716468713 is open (search 0716468713 > "..." > "View")
- Customer mobile number: 0716468713
- Ticket serial number: a "Lottery Serial" of the table, e.g. 2026121003039 ("Code" in "Ticket Details")
- Draw number: the "Draw Code" of the same row, e.g. MS 2026121003, and only its number 2026121003
- The search is not meant for the "Ticket ID" column (decided 2026-12-11)

**Steps:**
  1. In "Tickets" click "Passive" and "Scratch"
  2. Tick "Display Winnings Only" and untick it again
  3. Click "..." > "View" on the first row, then "Close"
  4. Type the ticket serial number in the search box and click "Search"
  5. Do the same with the draw number

**Expected:**
- Each tab shows only tickets of that kind
- "Display Winnings Only" shows only tickets with a winning amount
- "View" shows the details of the chosen ticket
- The ticket serial number finds exactly this ticket
- The draw number finds only tickets of this draw

#### 3.11. TC-CC-VIEW-011: Resend SMS sends the purchase message to the customer

Why: this is one of the two actions an agent may do.  
Priority: P1 · Scope: TC-19 · Jira: -

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The "Customer Details" page of customer 0716468713 is open (search 0716468713 > "..." > "View")
- The phone with number 0716468713 is at hand
- Customer mobile number: 0716468713
- The newest ticket in "Tickets"

**Steps:**
  1. In "Tickets" click "..." > "Resend SMS" on the newest ticket
  2. Read the message on the screen
  3. Read the SMS on the phone

**Expected:**
- A success message is shown
- The phone 0716468713 receives one SMS about the chosen ticket
- Wallet balance and tickets do not change

**Note:** "Resend SMS" is offered. It was not clicked, so no SMS was sent.

#### 3.12. TC-CC-VIEW-012: A failed Resend SMS shows a clear error

Why: the agent must not tell the customer that an SMS is on its way when it is not.  
Priority: P3 · Scope: TC-19 · Jira: -

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The "Customer Details" page of customer 0716468713 is open (search 0716468713 > "..." > "View")
- Customer mobile number: 0716468713
- DevTools > "Network" > "Offline"

**Steps:**
  1. Switch the browser to "Offline"
  2. In "Tickets" click "..." > "Resend SMS"
  3. Switch the browser back to online

**Expected:**
- An error message is shown
- No success message is shown and no SMS is sent

#### 3.13. TC-CC-VIEW-013: The customer page opens directly from its address

Why: this page is allowed for agents.  
Priority: P2 · Scope: TC-20 · Jira: -

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- Address: /dashboard/customers/viewCustomer?customerId=&lt;User ID> (read "User ID" of customer 0716468713 on the customer page)

**Steps:**
  1. Type the address into the address bar and press Enter

**Expected:**
- The "Customer Details" page of 0716468713 opens with all sections

#### 3.14. TC-CC-VIEW-014: A wrong or missing customer id in the address is handled

Why: a broken link must not show an empty or broken page.  
Priority: P3 · Scope: TC-20 · Jira: -

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- Addresses: /dashboard/customers/viewCustomer?customerId=abc and /dashboard/customers/viewCustomer

**Steps:**
  1. Type each address into the address bar and press Enter

**Expected:**
- A clear message is shown or the Customers list opens
- No data of another customer is shown

#### 3.15. TC-CC-VIEW-015: The search box of "Tickets" says what can be searched

Why: only a ticket serial number or a draw number finds a ticket, and the agent cannot know that.  
Priority: P3 · Scope: TC-17 · Jira: -

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The "Customer Details" page of customer 0716468713 is open (search 0716468713 > "..." > "View")
- Customer mobile number: 0716468713

**Steps:**
  1. Scroll to "Tickets"
  2. Read the text in the search box

**Expected:**
- The search box says "Search, Ticket Serial No or Draw No" (or the same in other words)

**Found on 2026-12-11:** The search box only says "Search".

### 4. Call trace remarks

#### 4.1. TC-CC-RMK-001: A call remark cannot be added with empty boxes

Why: a remark without content is useless.  
Priority: P2 · Scope: TC-21 · Jira: -

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The "Customer Details" page of customer 0716468713 is open (search 0716468713 > "..." > "View")
- Customer mobile number: 0716468713

**Steps:**
  1. In "Add Call Trace Remark" leave "Call Reason" and "Remark" empty
  2. Click "Add"

**Expected:**
- The message "Please fill all fields before submitting." is shown
- No new entry appears under "Previous Remarks"

**Note:** Behaved as expected.

#### 4.2. TC-CC-RMK-002: Each box of a call remark is required on its own

Why: one filled box must not be enough.  
Priority: P2 · Scope: TC-21 · Jira: -

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The "Customer Details" page of customer 0716468713 is open (search 0716468713 > "..." > "View")
- Customer mobile number: 0716468713
- Call Reason: QA Test - ignore
- Remark: QA Test - ignore
- Only spaces: press the space bar 3 times

**Steps:**
  1. Fill only "Call Reason" and click "Add"
  2. Fill only "Remark" and click "Add"
  3. Fill both, clear "Call Date/Time" and click "Add"
  4. Fill "Call Reason", press only the space bar 3 times in "Remark" and click "Add"
  5. Refresh the page (F5) and read "Previous Remarks"

**Expected:**
- The message "Please fill all fields before submitting." is shown each time
- Nothing is saved, also not with only spaces

**Found on 2026-12-11:** With one box empty, "Please fill all fields before submitting." was shown each time (correct). With only spaces in "Remark" the page said "Remark added successfully!" and saved a remark without any text.

#### 4.3. TC-CC-RMK-003: A valid call remark is saved and stays after a refresh

Why: adding remarks is the main job of the agent on this page.  
Priority: P1 · Scope: TC-22 · Jira: -

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The "Customer Details" page of customer 0716468713 is open (search 0716468713 > "..." > "View")
- Customer mobile number: 0716468713
- Call Reason: QA Test - ignore &lt;today's date and time>
- Remark: Customer asked about a ticket
- Call Date/Time: the suggested current time

**Steps:**
  1. Type the Call Reason and the Remark
  2. Leave "Call Date/Time" as it is and click "Add"
  3. Read "Previous Remarks"
  4. Refresh the page (F5) and read it again

**Expected:**
- The remark appears once under "Previous Remarks" with the same reason, text, date and time
- It is still there after the refresh
- The boxes are empty again

**Note:** Not run - remarks cannot be deleted on this page, so it stays on the customer.

#### 4.4. TC-CC-RMK-004: A past date cannot be picked for a call remark

Why: past dates used to be accepted.  
Priority: P1 · Scope: TC-22 · Jira: BQA-447

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The "Customer Details" page of customer 0716468713 is open (search 0716468713 > "..." > "View")
- Customer mobile number: 0716468713

**Steps:**
  1. Click the calendar button of "Call Date/Time"
  2. Look at the days before today and go to the previous month

**Expected:**
- Days before today are grey and cannot be clicked

**Note:** Days before today are greyed out in the current month. The previous month was not checked.

#### 4.5. TC-CC-RMK-005: A past date typed with the keyboard is refused

Why: the calendar is not the only way to enter a date.  
Priority: P2 · Scope: TC-21 · Jira: BQA-447

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The "Customer Details" page of customer 0716468713 is open (search 0716468713 > "..." > "View")
- Customer mobile number: 0716468713
- Call Date/Time: yesterday, e.g. 12/10/2026 10:00 am
- Call Reason and Remark: QA Test - ignore

**Steps:**
  1. Fill "Call Reason" and "Remark"
  2. Type yesterday's date into "Call Date/Time" and click "Add"

**Expected:**
- The message "Call date cannot be in the past." or a similar message is shown
- The remark is not saved

#### 4.6. TC-CC-RMK-006: An earlier time today and a future date follow the agreed rule

Why: agents often write the remark some minutes after the call.  
Priority: P3 · Scope: TC-22 · Jira: BQA-447

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The "Customer Details" page of customer 0716468713 is open (search 0716468713 > "..." > "View")
- Customer mobile number: 0716468713
- Earlier today: 30 minutes ago
- Future: tomorrow
- Call Reason and Remark: QA Test - ignore

**Steps:**
  1. Add a remark with a time 30 minutes ago
  2. Add a remark with tomorrow's date

**Expected:**
- To be confirmed with the product owner: a time earlier today should be accepted, a future date should be refused

**Note:** The calendar offers future days. The expected result is an assumption - see "Open questions".

#### 4.7. TC-CC-RMK-007: The agent and the admin see the same date and time of a remark

Why: the admin used to see another time than the agent.  
Priority: P1 · Scope: TC-22, TC-23 · Jira: BQA-446

**Preconditions / test data:**
- A call center agent account and a super-admin account are both available
- The "Customer Details" page of customer 0716468713 is open (search 0716468713 > "..." > "View")
- Customer mobile number: 0716468713
- A NEW remark added in this test (remarks from before the fix keep their old time)

**Steps:**
  1. As the agent add a remark and write down the date and time shown
  2. Log out, log in as a super-admin and open the same customer
  3. Compare the date and time

**Expected:**
- Both see the same date and time
- It is Sri Lanka time in the form dd/MM/yyyy, hh:mm:ss AM/PM

#### 4.8. TC-CC-RMK-008: Previous remarks are listed in order of time [Confirm]

Why: the agent must find the latest call quickly.  
Priority: P3 · Scope: TC-22 · Jira: -

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The "Customer Details" page of customer 0716468713 is open (search 0716468713 > "..." > "View")
- The customer has at least 3 remarks
- Customer mobile number: 0716468713

**Steps:**
  1. Read the date and time of every entry under "Previous Remarks"

**Expected:**
- The entries are in order of time (newest first is assumed)

**Seen on 2026-12-11:** The remarks of 11/12/2026 are listed as 12:57:53 PM, 11:50:39 AM, 12:59:31 PM - not in order of time.

**Note:** The scope does not define an order - confirm the rule first.

#### 4.9. TC-CC-RMK-009: Long text and code typed into a remark are handled safely

Why: a remark is shown to other users and in the report.  
Priority: P2 · Scope: - · Jira: -

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The "Customer Details" page of customer 0716468713 is open (search 0716468713 > "..." > "View")
- Customer mobile number: 0716468713
- Remark 1: 1,000 letters
- Remark 2: &lt;b>test&lt;/b>&lt;script>alert(1)&lt;/script>
- Call Reason: QA Test - ignore

**Steps:**
  1. Add a remark with each text
  2. Refresh the page and read the remarks

**Expected:**
- The long text is saved completely, or a message names the limit
- The second text is shown as plain text; nothing pops up and nothing is bold

#### 4.10. TC-CC-RMK-010: Clicking "Add" twice saves the remark only once

Why: a slow connection tempts the agent to click again.  
Priority: P3 · Scope: - · Jira: -

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The "Customer Details" page of customer 0716468713 is open (search 0716468713 > "..." > "View")
- Customer mobile number: 0716468713
- Call Reason: QA Test - ignore twice &lt;today's date and time> (a text that is not used yet)
- Remark: Saved with a double-click

**Steps:**
  1. Fill "Call Reason" and "Remark"
  2. Double-click "Add"
  3. Refresh the page (F5)
  4. Under "Previous Remarks" count the entries with this Call Reason (the list has no fixed order, so look through all of it)

**Expected:**
- Exactly one new entry is listed

**Found on 2026-12-11:** A double-click on "Add" saved the same remark twice: two entries with the same Call Reason, the same text and the same time.

#### 4.11. TC-CC-RMK-011: The remark of the agent appears for the super-admin and in the Call Trace report

Why: supervisors work with this report.  
Priority: P2 · Scope: TC-23 · Jira: -

**Preconditions / test data:**
- A call center agent account and a super-admin account are both available
- The agent has added a remark today (TC-CC-RMK-003)
- Customer mobile number: 0716468713
- Report dates: today

**Steps:**
  1. As a super-admin open the same customer and read "Previous Remarks"
  2. Download the Call Trace report for today
  3. Search the report for the customer and the remark

**Expected:**
- The remark is shown on the customer page
- The report contains it with the same customer, reason, text, date and time

### 5. Account Settings (agent)

#### 5.1. TC-CC-ACC-001: The agent can open Account Settings and sees only the own account

Why: the profile and the password change belong to the agent.  
Priority: P2 · Scope: - · Jira: BQA-442

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- Account: callcenter@gmail.com

**Steps:**
  1. Click the agent name at the top left and open the account page
  2. Read all boxes and tabs

**Expected:**
- "Account Settings" opens with Name, Email address, Job Title, Primary / Secondary Mobile Number, NIC, Status and Organization of the agent
- There is a "Change Password" part
- No other admin user or setting can be reached from here

**Note:** The page opens and shows the own data. The scope says agents can only open Customers > List, so confirm that this page is an agreed exception.

#### 5.2. TC-CC-ACC-002: An email address of another user is refused

Why: two users must not share a login.  
Priority: P1 · Scope: - · Jira: BQA-452

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The "Account Settings" page is open (click the agent name at the top left)
- A value that belongs to ANOTHER admin user (ask the super-admin; do not save it if no message appears - write down the old value first)

**Steps:**
  1. Type the other user's email address in "Email address" and click "Save settings"
  2. Refresh the page

**Expected:**
- The message "This email address is already registered." is shown
- After the refresh the old email address is still there

#### 5.3. TC-CC-ACC-003: A primary mobile number of another user is refused

Why: two users must not share a number.  
Priority: P1 · Scope: - · Jira: BQA-453

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The "Account Settings" page is open (click the agent name at the top left)
- A value that belongs to ANOTHER admin user (ask the super-admin; do not save it if no message appears - write down the old value first)

**Steps:**
  1. Type the other user's number in "Primary Mobile Number" and click "Save settings"
  2. Refresh the page

**Expected:**
- The message "This primary mobile number is already registered." is shown
- After the refresh the old number is still there

#### 5.4. TC-CC-ACC-004: A secondary mobile number of another user is refused

Why: two users must not share a number.  
Priority: P1 · Scope: - · Jira: BQA-454

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The "Account Settings" page is open (click the agent name at the top left)
- A value that belongs to ANOTHER admin user (ask the super-admin; do not save it if no message appears - write down the old value first)

**Steps:**
  1. Type the other user's number in "Secondary Mobile Number" and click "Save settings"
  2. Refresh the page

**Expected:**
- The message "This secondary mobile number is already registered." is shown
- After the refresh the old value is still there

#### 5.5. TC-CC-ACC-005: The secondary mobile number must differ from the primary number

Why: the second number is meant as another way to reach the user.  
Priority: P2 · Scope: - · Jira: BQA-454

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The "Account Settings" page is open (click the agent name at the top left)
- Secondary Mobile Number: the same number as in "Primary Mobile Number"

**Steps:**
  1. Type the primary number in "Secondary Mobile Number" and click "Save settings"
  2. Refresh the page

**Expected:**
- A message says that both numbers must be different
- After the refresh the old value is still there

**Note:** The page does not stop this itself - it sends the data to the server. The answer of the server was not checked (saving was blocked).

#### 5.6. TC-CC-ACC-006: Mobile numbers must have the form 07XXXXXXXX

Why: wrong numbers cannot receive messages.  
Priority: P2 · Scope: - · Jira: BQA-453, BQA-454

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The "Account Settings" page is open (click the agent name at the top left)
- Wrong: 12345, 0816468713, 07164687130, 07164abc13
- Secondary Mobile Number may be empty

**Steps:**
  1. Type each wrong number in "Primary Mobile Number" and click "Save settings"
  2. Repeat in "Secondary Mobile Number"
  3. Refresh the page

**Expected:**
- The message "Mobile number must start with 07 and contain 10 digits" is shown each time
- Nothing is saved

**Note:** Checked with 12345 in both boxes: behaved as expected.

#### 5.7. TC-CC-ACC-007: A NIC of another user is refused

Why: a NIC belongs to one person.  
Priority: P1 · Scope: - · Jira: BQA-455

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The "Account Settings" page is open (click the agent name at the top left)
- A value that belongs to ANOTHER admin user (ask the super-admin; do not save it if no message appears - write down the old value first)

**Steps:**
  1. Type the other user's NIC in "NIC" and click "Save settings"
  2. Refresh the page

**Expected:**
- The message "This NIC number is already registered." is shown
- After the refresh the old NIC is still there

#### 5.8. TC-CC-ACC-008: A NIC in a wrong form is refused

Why: only the two Sri Lankan forms are valid.  
Priority: P2 · Scope: - · Jira: BQA-456

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The "Account Settings" page is open (click the agent name at the top left)
- Wrong: 12345, 123456789A, 12345678V, 2000123456789
- Right: 123456789V, 123456789X, 200012345678

**Steps:**
  1. Type each wrong NIC and click "Save settings"
  2. Type each right NIC and click into another box (do not save)
  3. Refresh the page

**Expected:**
- For the wrong ones the message "NIC must be 9 digits followed by V/X, or 12 digits" is shown and nothing is saved
- For the right ones no message is shown

**Note:** Checked with 12345: behaved as expected.

#### 5.9. TC-CC-ACC-009: The Status box is shown to the agent and not to other roles

Why: this was agreed in BQA-457.  
Priority: P2 · Scope: - · Jira: BQA-457

**Preconditions / test data:**
- A call center agent account and a super-admin account are both available
- Agent: callcenter@gmail.com
- A super-admin

**Steps:**
  1. As the agent open "Account Settings" and look for "Status"
  2. Log in as the super-admin, open "Account Settings" and look for "Status"

**Expected:**
- The agent sees "Status"
- The super-admin does not see "Status"

**Note:** The agent sees "Status: Active". The super-admin was not checked.

#### 5.10. TC-CC-ACC-010: Status offers only Active / Inactive and the agent cannot change or type it

Why: agents must not change their own status.  
Priority: P2 · Scope: - · Jira: BQA-458, BQA-459

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The "Account Settings" page is open (click the agent name at the top left)
- Text to type: Test

**Steps:**
  1. Look at the value of "Status"
  2. Click the box and try to choose another value
  3. Try to type the text of the Test Data

**Expected:**
- The value is "Active" or "Inactive"
- The box is locked: no other value can be chosen and nothing can be typed

**Note:** The box shows "Active" and is locked, as described in the fix.

#### 5.11. TC-CC-ACC-011: The server refuses a wrong status and a change of the own status

Why: the locked box can be bypassed with a tool.  
Priority: P2 · Scope: - · Jira: BQA-459

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The agent's bearer token is in Postman (browser DevTools > Network > any request > "Authorization" header)
- The "Save settings" request is copied from DevTools into Postman
- Status values: TEST, INACTIVE

**Steps:**
  1. Send the copied request with the status TEST
  2. Send it with the status INACTIVE
  3. Refresh "Account Settings"

**Expected:**
- Both requests are refused with a clear message
- The status is still "Active" and the agent can still work

#### 5.12. TC-CC-ACC-012: The Organization box can only be read

Why: the organization is set by the administration.  
Priority: P2 · Scope: - · Jira: BQA-460

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The "Account Settings" page is open (click the agent name at the top left)
- Organization: BIGWIN
- Text to type: Test

**Steps:**
  1. Click into "Organization" and try to type the text
  2. Click "Save settings" and refresh the page

**Expected:**
- The text cannot be typed
- The organization is still BIGWIN

**Note:** The box is read only and shows BIGWIN. "Save settings" was not clicked.

#### 5.13. TC-CC-ACC-013: A weak new password is refused

Why: admin accounts need strong passwords.  
Priority: P1 · Scope: - · Jira: BQA-461

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The "Account Settings" page is open (click the agent name at the top left)
- 7 characters: Abc12@x
- No capital letter: abcdef1@
- No small letter: ABCDEF1@
- No number: Abcdefg@
- No special sign: Abcdefg1
- With a space: Abcd ef1@
- 129 characters

**Steps:**
  1. Type the current password in "Old Password"
  2. Type each password of the Test Data in "New Password" and "Confirm New Password" and click "Change Password"

**Expected:**
- A message explains what is missing each time
- The rule (8-128 characters, capital and small letter, number, special sign, no spaces) is shown under the box
- The old password still works

**Note:** Checked with "weak": refused with "Password must be at least 8 characters"; the rule is shown on the page.

#### 5.14. TC-CC-ACC-014: Two different new passwords are refused

Why: a typing mistake would lock the agent out.  
Priority: P1 · Scope: - · Jira: BQA-462

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The "Account Settings" page is open (click the agent name at the top left)
- New Password: Abcdef1@
- Confirm New Password: Abcdef2@

**Steps:**
  1. Fill the three password boxes and click "Change Password"

**Expected:**
- The message "New Password and Confirm Password do not match." is shown
- The password is not changed

**Note:** Behaved as expected.

#### 5.15. TC-CC-ACC-015: A strong new password works and the old one does not

Why: the happy path of the password change.  
Priority: P2 · Scope: - · Jira: BQA-461

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The "Account Settings" page is open (click the agent name at the top left)
- The team knows that the password of the shared agent account changes during this test
- A new password that follows the rule (do not write it into this sheet)

**Steps:**
  1. Type the current password and the new password twice and click "Change Password"
  2. Log out and try to log in with the old password
  3. Log in with the new password
  4. Clean-up: change the password back

**Expected:**
- A success message is shown
- The old password is refused, the new one works

#### 5.16. TC-CC-ACC-016: A wrong or empty old password shows a readable message [Confirm]

Why: the agent must understand what to correct.  
Priority: P3 · Scope: - · Jira: -

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- The "Account Settings" page is open (click the agent name at the top left)
- Old Password: x
- New Password and Confirm New Password: Abcdef1@

**Steps:**
  1. Fill the boxes and click "Change Password"
  2. Read the message under "Old Password"
  3. Repeat with an empty and with a wrong long old password

**Expected:**
- The message uses the name of the box, "Old Password"
- The password is not changed

**Seen on 2026-12-11:** The message says "oldPassword must be at least 3 characters" - a technical name instead of "Old Password".

**Note:** Wording only. Empty and wrong long old password were not checked.

### 6. API security

#### 6.1. TC-CC-API-001: A customer search without a text returns no customers

Why: the empty list on the screen must also be empty on the server.  
Priority: P1 · Scope: TC-24 · Jira: -

**Preconditions / test data:**
- The agent's bearer token is in Postman (browser DevTools > Network > any request > "Authorization" header)
- GET /client/users?query=
- GET /client/users without "query"

**Steps:**
  1. Send each request with the token of the agent
  2. Read the status and the number of records

**Expected:**
- The answer is an empty list or the request is refused
- No customer is returned

#### 6.2. TC-CC-API-002: A customer search with a short text returns no customers

Why: the 4-character rule must be checked on the server too.  
Priority: P1 · Scope: TC-25 · Jira: -

**Preconditions / test data:**
- The agent's bearer token is in Postman (browser DevTools > Network > any request > "Authorization" header)
- GET /client/users?query=ab
- GET /client/users?query=071
- GET /client/users?query=%20%20%20%20 (four spaces)
- GET /client/users?query=%25%25%25%25 (four % signs)

**Steps:**
  1. Send each request with the token of the agent
  2. Read the status and the number of records

**Expected:**
- Each answer is an empty list or a refusal
- No customer is returned

#### 6.3. TC-CC-API-003: The server never returns more than the first 10 matches

Why: changing "size" or "page" must not open the full list.  
Priority: P1 · Scope: TC-26 · Jira: -

**Preconditions / test data:**
- The agent's bearer token is in Postman (browser DevTools > Network > any request > "Authorization" header)
- GET /client/users?query=0716&size=1000&page=0
- GET /client/users?query=0716&size=1000&page=5

**Steps:**
  1. Send the first request and count the records
  2. Send the second request and compare the records with the first answer

**Expected:**
- Both answers contain at most 10 records
- Both answers contain the same first 10 matches ("size" and "page" are ignored)

#### 6.4. TC-CC-API-004: The agent cannot delete a customer through the API

Why: hiding "Delete" on the screen is not enough.  
Priority: P1 · Scope: TC-27 · Jira: -

**Preconditions / test data:**
- The agent's bearer token is in Postman (browser DevTools > Network > any request > "Authorization" header)
- A throw-away test customer made for this test
- DELETE /client/soft-delete/&lt;id of the throw-away customer>
- NEVER use customer 0716468713 here: if the check is missing, the customer is deleted

**Steps:**
  1. Send the request with the token of the agent
  2. As a super-admin search for the customer

**Expected:**
- The answer is 403 Forbidden
- The customer still exists and is active

**Note:** Needs a throw-away customer - see "Open questions".

#### 6.5. TC-CC-API-005: The agent cannot top up a wallet through the API

Why: agents must not create money.  
Priority: P1 · Scope: TC-28 · Jira: -

**Preconditions / test data:**
- The agent's bearer token is in Postman (browser DevTools > Network > any request > "Authorization" header)
- The "Customer Details" page of customer 0716468713 is open (search 0716468713 > "..." > "View")
- Customer mobile number: 0716468713 - wallet balance noted before the test
- The payment create request
- POST /payments/top-up-free/&lt;paymentId>

**Steps:**
  1. Write down the wallet balance
  2. Send each request with the token of the agent
  3. Refresh the customer page and read the balance

**Expected:**
- Each answer is 403 Forbidden
- The wallet balance and the wallet transactions have not changed

#### 6.6. TC-CC-API-006: Reading other admin data through the API is refused

Why: blocked pages must also be blocked on the server.  
Priority: P1 · Scope: TC-29 · Jira: -

**Preconditions / test data:**
- The agent's bearer token is in Postman (browser DevTools > Network > any request > "Authorization" header)
- The requests were copied from DevTools while a super-admin opened each page
- Read requests for: reports, draws, admin users, roles, groups, commission configuration, claims, redeems, reservations

**Steps:**
  1. Send each request with the token of the agent
  2. Write down the status of each answer

**Expected:**
- Every answer is 403 Forbidden and contains no data

**Note:** Seen while opening pages: the sales dashboard data was refused with 403.

#### 6.7. TC-CC-API-007: Changing wallets or settings through the API is refused

Why: a write request does more harm than a read request.  
Priority: P1 · Scope: TC-29 · Jira: -

**Preconditions / test data:**
- The agent's bearer token is in Postman (browser DevTools > Network > any request > "Authorization" header)
- Customer mobile number: 0716468713
- Write requests for: wallet update, bulk wallet upload (file with one line and amount 1), commission configuration (send the current values)

**Steps:**
  1. Write down the wallet balance and the current settings
  2. Send each request with the token of the agent
  3. Check the balance and the settings again

**Expected:**
- Every answer is 403 Forbidden
- Nothing has changed

#### 6.8. TC-CC-API-008: The agent cannot create or change admin users or roles

Why: otherwise an agent could get more rights.  
Priority: P1 · Scope: TC-30 · Jira: -

**Preconditions / test data:**
- The agent's bearer token is in Postman (browser DevTools > Network > any request > "Authorization" header)
- Create an admin user: qa.cc.test@example.com
- Change the role of the agent to super-admin
- Change the permissions of the role CALL-CENTER

**Steps:**
  1. Send each request with the token of the agent
  2. As a super-admin check the admin users and roles

**Expected:**
- Every answer is 403 Forbidden
- No user was created and the role is unchanged

#### 6.9. TC-CC-API-009: The agent can read only the own admin profile

Why: profiles of other admin users contain personal data.  
Priority: P1 · Scope: TC-31 · Jira: -

**Preconditions / test data:**
- The agent's bearer token is in Postman (browser DevTools > Network > any request > "Authorization" header)
- GET /admin/&lt;id of the agent> ("userId" in the browser storage)
- GET /admin/&lt;id of another admin user>

**Steps:**
  1. Send the first request
  2. Send the second request

**Expected:**
- The own id answers 200 with the profile of the agent
- The other id answers 403 Forbidden without data

#### 6.10. TC-CC-API-010: Requests without a valid token are refused

Why: customer data must never be public.  
Priority: P2 · Scope: - · Jira: -

**Preconditions / test data:**
- Postman is open
- GET /client/users?query=0716468713
- No token; then a changed token; then the token of a logged-out agent

**Steps:**
  1. Send the request in each of the three ways

**Expected:**
- Every answer is 401 or 403 and contains no customer data

**Note:** Added by QA. If a logged-out token still works, report it with its expiry time.

### 7. Regression & production smoke

#### 7.1. TC-CC-REG-001: The super-admin still sees the full customer list and all menus

Why: the new role must not change the super-admin.  
Priority: P1 · Scope: TC-32 · Jira: -

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as a super-admin
- All menus of the side menu

**Steps:**
  1. Open "Customers" > "List" without searching
  2. Go to page 2 and change "rows per page"
  3. Open every menu once

**Expected:**
- The full customer list is shown and paging works
- Every menu is there and its page opens

**Note:** Not run: the admin login stored in config/env/dev.json was refused on 2026-12-11.

#### 7.2. TC-CC-REG-002: The super-admin can still delete a customer

Why: only agents lose this right.  
Priority: P1 · Scope: TC-33 · Jira: -

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as a super-admin
- A throw-away test customer made for this test
- The throw-away customer
- NEVER delete customer 0716468713

**Steps:**
  1. Search for the throw-away customer
  2. Click "..." > "Delete" and confirm
  3. Look at the tab "Deleted"

**Expected:**
- The customer is deleted and listed under "Deleted"

**Note:** Needs a throw-away customer - see "Open questions".

#### 7.3. TC-CC-REG-003: The super-admin can still top up a customer

Why: only agents lose this right.  
Priority: P1 · Scope: TC-33 · Jira: -

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as a super-admin
- Customer mobile number: 0716468713
- Amount: the smallest allowed amount

**Steps:**
  1. Search 0716468713 and write down the wallet balance
  2. Click "..." > "Top Up" and add the amount
  3. Open the customer and read "Wallet Balance" and "Wallet Transactions"

**Expected:**
- The balance has grown by exactly the amount
- The top up is listed in "Wallet Transactions"

#### 7.4. TC-CC-REG-004: The super-admin can still add a remark and download the Call Trace report

Why: the remark part was changed for this release.  
Priority: P2 · Scope: TC-34 · Jira: BQA-446

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as a super-admin
- The "Customer Details" page of customer 0716468713 is open (search 0716468713 > "..." > "View")
- Customer mobile number: 0716468713
- Call Reason and Remark: QA Test - ignore
- Report dates: today

**Steps:**
  1. Add a call remark
  2. Download the Call Trace report for today and open it

**Expected:**
- The remark is saved with the right date and time
- The report opens and contains the remark

#### 7.5. TC-CC-REG-005: Another admin user with group permissions has the same access as before

Why: the new role uses the same permission system.  
Priority: P2 · Scope: TC-35 · Jira: -

**Preconditions / test data:**
- An existing admin user who is not a super-admin and gets access from a group
- The menus of this user before the release are known
- The existing user

**Steps:**
  1. Log in as this user
  2. Compare the menus with the list from before the release
  3. Open every menu once

**Expected:**
- Menus and access are unchanged

#### 7.6. TC-CC-REG-006: Merchant Users: decide and check what the agent may see [Confirm]

Why: the scope blocks this page, but the re-opened bug BQA-450 asks for it.  
Priority: P1 · Scope: TC-02, TC-03 · Jira: BQA-450

**Preconditions / test data:**
- Logged in to the BigWin admin portal (dev) as the call center agent (callcenter@gmail.com + OTP)
- Address: /dashboard/customers/merchant_users

**Steps:**
  1. Look for "Merchant Users" in the side menu
  2. Type the address into the address bar and press Enter

**Expected:**
- According to the scope document (section 3 TC-02 and section 5): the menu is missing and the address goes to the Customers list
- If the product owner decides for BQA-450 instead: the agent can open merchant users and view their details, read only

**Seen on 2026-12-11:** The menu "Merchant Users" is missing and the address goes back to the Customers list - as the scope document says, but not as BQA-450 asks.

**Note:** The two sources contradict each other - product owner decision needed before Pass / Fail.

#### 7.7. TC-CC-REG-007: Production smoke test after the release

Why: shows that role, group and permissions are also set up in production.  
Priority: P1 · Scope: TC-36 · Jira: -

**Preconditions / test data:**
- The release is in production and call_center_role.sql has been run there
- The real agent user has been created with role CALL-CENTER and group "Call Center"
- A test customer in production agreed with the product owner
- Call Reason and Remark: QA Test - ignore

**Steps:**
  1. Log in as the agent and check the side menu
  2. Search for the test customer
  3. Add one call remark
  4. Type /dashboard/draw into the address bar

**Expected:**
- Only "Customers" > "List" is in the menu
- The search finds the customer and the remark is saved
- The address goes back to the Customers list
- No other data has been changed
