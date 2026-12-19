# AMS Apartment user guide

AMS Apartment keeps your apartment records on this computer. It does not send
bills or backups over the internet. Save backups yourself so you have a copy if
the laptop is lost or damaged.

## First launch

The first time you open the app, enter **1111** on the lock screen. The app
starts with empty lists for units, tenants, bills and expenses. Change the
default password before adding real records:

1. Open **Settings**.
2. Under **Change password**, enter the current password, then enter and
   confirm your new password.
3. Choose **Change password**.

The default rent and utility rates can also be changed in Settings. They are
suggestions used when adding a tenant; you can adjust rates for each tenant.

## Add a unit

1. Open **Units** and choose **Add unit**.
2. Enter a name, such as “Room 1”, and its usual monthly rent. Add a note if it
   will help you identify the unit.
3. Save the unit.

## Add a tenant

1. Open **Tenants** and choose **Add tenant**.
2. Enter the tenant’s name and move-in details. Choose the unit they live in,
   then check the rent, electric rate, water rate and deposit.
3. Save the tenant.

You can open a tenant’s name to see their details and bill history. When a
tenant leaves, use **Move out** so their old bills remain in your records and
the unit becomes available.

## Create and save a bill

1. Open **New Bill** and choose an active tenant.
2. Check the billing dates, rent, rates and previous meter readings. Enter the
   current electric and water readings. Add any extra charge lines if needed.
3. Review the receipt preview and total. Correct any items shown in red.
4. Choose **Save bill**.

The saved bill appears under **Bills**. To record a payment, use the paid
control beside the bill. You can also mark an unpaid bill paid from the
Dashboard. The app records the payment date.

To share a bill as text, open **Bills**, open the bill’s **Actions** menu and
choose **Copy bill text**. Paste the copied text into the message or email you
use with the tenant. The app does not send messages.

## Print or save a PDF

In **Bills**, open the bill’s **Actions** menu and choose **Print** or **Save as
PDF**. Print opens the Windows print dialog. Saving a PDF opens a Windows save
dialog; choose a folder and file name you will remember.

## Record expenses

1. Open **Expenses** and choose **Add expense**.
2. Enter the date, amount and category. Choose a unit if the cost belongs to
   one unit; otherwise leave it for the whole building.
3. Add a short description and save.

## Reports

Open **Reports** and choose a month to view bills issued, payments collected,
unpaid amounts, expenses and net income. You can print the unpaid-bill list.
The CSV buttons save bill or expense lists that can be opened in a spreadsheet
program.

## Back up and restore

Backups are manual; the app does not make them automatically.

1. Open **Settings** and choose **Save backup file**.
2. In the Windows save dialog, choose a folder and save the JSON file.
3. Keep a copy somewhere separate from the laptop, such as a USB drive stored
   safely. Do not rely on a copy that exists only on this computer.

To restore, choose **Restore from backup**, select the backup JSON file, review
the date and record counts, then confirm. Restoring replaces the current units,
tenants, bills and expenses. The app keeps the password currently in use and
makes a safety copy of the current data before replacing it. The newest three
safety copies are kept. **Check data** reports problems but does not repair
records.

## If you forget the password

There is no password-reset or online-recovery feature. The password is stored
with the app’s local data, and backup files do not contain it. Restoring a
backup restores records but keeps the password already set on this computer,
so a backup will not unlock the app. Do not delete the data file or the
AMS Apartment folder to try to reset the password; that can remove your
records. Contact the person supporting the app before taking any recovery
steps.
