using System.Text.RegularExpressions;

namespace Arasta.Domain.Account;

public static partial class AccountRules
{
    [GeneratedRegex(@"^(\+90|0)?5\d{9}$|^\+?\d{10,15}$", RegexOptions.CultureInvariant)]
    private static partial Regex PhoneRegex();

    public static (bool IsValid, string? ErrorMessage) ValidateAddress(
        string? title,
        string? recipientName,
        string? phone,
        string? city,
        string? district,
        string? neighborhood,
        string? addressLine)
    {
        if (string.IsNullOrWhiteSpace(title))
            return (false, "Adres başlığı zorunludur.");
        if (string.IsNullOrWhiteSpace(recipientName))
            return (false, "Alıcı adı zorunludur.");
        if (string.IsNullOrWhiteSpace(phone))
            return (false, "İletişim telefonu zorunludur.");

        var normalizedPhone = new string(phone.Where(c => char.IsDigit(c) || c == '+').ToArray());
        if (!PhoneRegex().IsMatch(normalizedPhone))
            return (false, "Geçerli bir telefon numarası giriniz.");

        if (string.IsNullOrWhiteSpace(city))
            return (false, "İl alanı zorunludur.");
        if (string.IsNullOrWhiteSpace(district))
            return (false, "İlçe alanı zorunludur.");
        if (string.IsNullOrWhiteSpace(neighborhood))
            return (false, "Mahalle alanı zorunludur.");
        if (string.IsNullOrWhiteSpace(addressLine) || addressLine.Trim().Length < 5)
            return (false, "Açık adres en az 5 karakter olmalıdır.");

        return (true, null);
    }

    public static void ApplyDefaultAddressFlags(
        IList<CustomerAddressRecord> userAddresses,
        CustomerAddressRecord target,
        bool setDefaultShipping,
        bool setDefaultBilling)
    {
        if (userAddresses.Count == 1)
        {
            target.IsDefaultShipping = true;
            target.IsDefaultBilling = true;
            return;
        }

        if (setDefaultShipping)
        {
            foreach (var addr in userAddresses)
            {
                addr.IsDefaultShipping = addr.Id == target.Id;
            }
        }
        else if (!userAddresses.Any(a => a.IsDefaultShipping))
        {
            target.IsDefaultShipping = true;
        }

        if (setDefaultBilling)
        {
            foreach (var addr in userAddresses)
            {
                addr.IsDefaultBilling = addr.Id == target.Id;
            }
        }
        else if (!userAddresses.Any(a => a.IsDefaultBilling))
        {
            target.IsDefaultBilling = true;
        }
    }

    public static void ReassignDefaultsAfterDelete(IList<CustomerAddressRecord> remainingAddresses)
    {
        if (remainingAddresses.Count == 0) return;

        var fallback = remainingAddresses
            .OrderByDescending(a => a.UpdatedAtUtc)
            .First();

        if (!remainingAddresses.Any(a => a.IsDefaultShipping))
        {
            fallback.IsDefaultShipping = true;
        }

        if (!remainingAddresses.Any(a => a.IsDefaultBilling))
        {
            fallback.IsDefaultBilling = true;
        }
    }

    public static bool CanAccessThread(MessageThread thread, Guid userId)
        => thread.CustomerUserId == userId || thread.VendorUserId == userId;

    public static bool CanAccessNotification(UserNotification notification, Guid userId)
        => notification.UserId == userId;

    public static bool IsValidTurkishPhone(string? phone)
    {
        if (string.IsNullOrWhiteSpace(phone))
            return false;

        var digits = new string(phone.Where(char.IsDigit).ToArray());
        if (digits.StartsWith("90", StringComparison.Ordinal) && digits.Length == 12)
            digits = digits[2..];
        if (digits.StartsWith("0", StringComparison.Ordinal) && digits.Length == 11)
            digits = digits[1..];

        return digits.Length == 10 && digits.StartsWith('5');
    }
}
