using Arasta.Domain.Account;

namespace Arasta.UnitTests;

public sealed class AccountUnitTests
{
    [Fact]
    public void AccountRules_ValidateAddress_AcceptsValid_AndRejectsInvalid()
    {
        Assert.True(AccountRules.ValidateAddress(
            "Ev", "Ayşe Demir", "05321234567", "Ankara", "Çankaya", "Kavaklıdere", "Atatürk Bulvarı No: 12").IsValid);

        Assert.False(AccountRules.ValidateAddress(
            "Ev", "Ayşe Demir", "123", "Ankara", "Çankaya", "Kavaklıdere", "Atatürk Bulvarı No: 12").IsValid);

        Assert.False(AccountRules.ValidateAddress(
            "Ev", "Ayşe Demir", "05321234567", "Ankara", "Çankaya", "", "Atatürk Bulvarı No: 12").IsValid);

        Assert.False(AccountRules.ValidateAddress(
            "Ev", "Ayşe Demir", "05321234567", "Ankara", "Çankaya", "Kavaklıdere", "abc").IsValid);
    }

    [Fact]
    public void AccountRules_MaintainsSingleDefaultAddress_AndReassignsOnDelete()
    {
        var userId = Guid.NewGuid();
        var a1 = new CustomerAddressRecord { Id = Guid.NewGuid(), UserId = userId, UpdatedAtUtc = DateTimeOffset.UtcNow.AddMinutes(-10) };
        var a2 = new CustomerAddressRecord { Id = Guid.NewGuid(), UserId = userId, UpdatedAtUtc = DateTimeOffset.UtcNow };
        var list = new List<CustomerAddressRecord> { a1 };

        AccountRules.ApplyDefaultAddressFlags(list, a1, false, false);
        Assert.True(a1.IsDefaultShipping);
        Assert.True(a1.IsDefaultBilling);

        list.Add(a2);
        AccountRules.ApplyDefaultAddressFlags(list, a2, true, true);
        Assert.False(a1.IsDefaultShipping);
        Assert.False(a1.IsDefaultBilling);
        Assert.True(a2.IsDefaultShipping);
        Assert.True(a2.IsDefaultBilling);

        // Delete a2 -> a1 must be promoted back to default
        list.Remove(a2);
        AccountRules.ReassignDefaultsAfterDelete(list);
        Assert.True(a1.IsDefaultShipping);
        Assert.True(a1.IsDefaultBilling);
    }

    [Fact]
    public void AccountRules_EnforcesThreadAndNotificationOwnership()
    {
        var custId = Guid.NewGuid();
        var vendorId = Guid.NewGuid();
        var intruderId = Guid.NewGuid();

        var thread = new MessageThread { CustomerUserId = custId, VendorUserId = vendorId };
        Assert.True(AccountRules.CanAccessThread(thread, custId));
        Assert.True(AccountRules.CanAccessThread(thread, vendorId));
        Assert.False(AccountRules.CanAccessThread(thread, intruderId));

        var notif = new UserNotification { UserId = custId };
        Assert.True(AccountRules.CanAccessNotification(notif, custId));
        Assert.False(AccountRules.CanAccessNotification(notif, intruderId));
    }

    [Theory]
    [InlineData("05551112233", true)]
    [InlineData("+90 555 111 22 33", true)]
    [InlineData("5551112233", true)]
    [InlineData("02121112233", false)]
    [InlineData("12345", false)]
    [InlineData("", false)]
    [InlineData(null, false)]
    public void TurkishPhoneValidation_AcceptsValidMobile_AndRejectsInvalid(string? phone, bool expected)
    {
        Assert.Equal(expected, AccountRules.IsValidTurkishPhone(phone));
    }
}
