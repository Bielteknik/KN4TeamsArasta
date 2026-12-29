using System.Buffers.Binary;
using System.Security.Cryptography;
using System.Text;

namespace Arasta.Domain.Media;

public enum MediaAssetStatus
{
    Pending = 0,
    Processing = 1,
    Ready = 2,
    Failed = 3,
    Archived = 4
}

public enum MediaVariantKind
{
    Original = 0,
    Thumbnail = 1,
    Card = 2,
    Detail = 3,
    Hero = 4
}

public enum MediaUsageTargetType
{
    ProductImage = 0,
    StoreLogo = 1,
    StoreCover = 2,
    CollectionCover = 3,
    CmsContentItem = 4,
    CmsContentPage = 5,
    CmsContentSection = 6
}

public static class MediaStatusTransitions
{
    private static readonly IReadOnlyDictionary<MediaAssetStatus, MediaAssetStatus[]> Allowed =
        new Dictionary<MediaAssetStatus, MediaAssetStatus[]>
        {
            [MediaAssetStatus.Pending] = [MediaAssetStatus.Processing, MediaAssetStatus.Ready, MediaAssetStatus.Failed, MediaAssetStatus.Archived],
            [MediaAssetStatus.Processing] = [MediaAssetStatus.Ready, MediaAssetStatus.Failed, MediaAssetStatus.Archived],
            [MediaAssetStatus.Ready] = [MediaAssetStatus.Processing, MediaAssetStatus.Archived],
            [MediaAssetStatus.Failed] = [MediaAssetStatus.Pending, MediaAssetStatus.Processing, MediaAssetStatus.Archived],
            [MediaAssetStatus.Archived] = [MediaAssetStatus.Ready]
        };

    public static bool CanTransition(MediaAssetStatus from, MediaAssetStatus to)
        => Allowed.TryGetValue(from, out var targets) && targets.Contains(to);
}

public static class MediaSecurityValidator
{
    public const long MaxImageBytes = 10 * 1024 * 1024; // 10 MB

    private static readonly IReadOnlyDictionary<string, string[]> AllowedMimeExtensions =
        new Dictionary<string, string[]>(StringComparer.OrdinalIgnoreCase)
        {
            ["image/jpeg"] = [".jpg", ".jpeg"],
            ["image/png"] = [".png"],
            ["image/webp"] = [".webp"],
            ["image/avif"] = [".avif"]
        };

    public static (bool IsValid, string? ErrorMessage) ValidateUploadRequest(
        string? fileName,
        string? contentType,
        long fileSize)
    {
        if (string.IsNullOrWhiteSpace(fileName))
            return (false, "Dosya adı zorunludur.");

        if (ContainsPathTraversal(fileName))
            return (false, "Dosya adı geçersiz yol karakterleri (path traversal) içeremez.");

        var ext = Path.GetExtension(fileName)?.Trim().ToLowerInvariant() ?? string.Empty;
        if (ext == ".svg" || string.Equals(contentType, "image/svg+xml", StringComparison.OrdinalIgnoreCase))
            return (false, "Güvenlik politikası gereği SVG dosyaları kabul edilmemektedir.");

        if (string.IsNullOrWhiteSpace(contentType) || !AllowedMimeExtensions.TryGetValue(contentType.Trim(), out var validExts))
            return (false, "Yalnızca JPEG, PNG, WebP veya AVIF görselleri kabul edilir.");

        if (!validExts.Contains(ext, StringComparer.OrdinalIgnoreCase))
            return (false, $"Dosya uzantısı ({ext}) belirtilen MIME türü ({contentType}) ile uyuşmuyor.");

        if (fileSize <= 0 || fileSize > MaxImageBytes)
            return (false, $"Görsel boyutu 1 byte ile {MaxImageBytes / (1024 * 1024)} MB arasında olmalıdır.");

        return (true, null);
    }

    public static bool ContainsPathTraversal(string fileName)
    {
        return fileName.Contains("..", StringComparison.Ordinal)
               || fileName.Contains('/')
               || fileName.Contains('\\')
               || fileName.Contains('\0');
    }

    public static string SanitizeFileName(string fileName)
    {
        var baseName = Path.GetFileNameWithoutExtension(fileName)?.Trim() ?? "media";
        var ext = Path.GetExtension(fileName)?.Trim().ToLowerInvariant() ?? ".bin";
        var sb = new StringBuilder(baseName.Length);

        foreach (var ch in baseName.ToLowerInvariant())
        {
            if (ch is (>= 'a' and <= 'z') or (>= '0' and <= '9') or '-' or '_')
            {
                sb.Append(ch);
            }
            else if (char.IsWhiteSpace(ch))
            {
                sb.Append('-');
            }
        }

        var cleanBase = sb.ToString().Trim('-');
        if (string.IsNullOrWhiteSpace(cleanBase))
        {
            cleanBase = "media";
        }
        if (cleanBase.Length > 80)
        {
            cleanBase = cleanBase[..80];
        }

        return $"{cleanBase}{ext}";
    }

    public static string GenerateRandomStorageKey(string scope, Guid ownerId, string extension)
    {
        var safeScope = new string(scope.Where(char.IsLetterOrDigit).ToArray()).ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(safeScope)) safeScope = "media";

        var ext = extension.StartsWith('.') ? extension.ToLowerInvariant() : $".{extension.ToLowerInvariant()}";
        if (ext is not (".jpg" or ".jpeg" or ".png" or ".webp" or ".avif"))
        {
            ext = ".bin";
        }

        return $"{safeScope}/{ownerId:N}/{Guid.NewGuid():N}{ext}";
    }

    public static (bool IsValid, string DetectedFormat, string? ErrorMessage) ValidateBinarySignature(
        ReadOnlySpan<byte> bytes,
        string expectedContentType)
    {
        if (bytes.Length < 12)
        {
            return (false, string.Empty, "Dosya içeriği geçerli bir görsel imzası için çok küçük.");
        }

        var detected = DetectFormatFromMagicBytes(bytes);
        if (string.IsNullOrEmpty(detected))
        {
            return (false, string.Empty, "Dosya içeriği desteklenen bir görsel imzasıyla (JPEG/PNG/WebP/AVIF) eşleşmiyor.");
        }

        var expectedFormat = expectedContentType.Trim().ToLowerInvariant() switch
        {
            "image/jpeg" => "jpeg",
            "image/png" => "png",
            "image/webp" => "webp",
            "image/avif" => "avif",
            _ => string.Empty
        };

        if (!string.Equals(detected, expectedFormat, StringComparison.Ordinal))
        {
            return (false, detected, $"Dosya imzası ({detected}) beyan edilen MIME türü ({expectedContentType}) ile uyuşmuyor.");
        }

        return (true, detected, null);
    }

    public static string DetectFormatFromMagicBytes(ReadOnlySpan<byte> bytes)
    {
        if (bytes.Length >= 3 && bytes[0] == 0xFF && bytes[1] == 0xD8 && bytes[2] == 0xFF)
            return "jpeg";

        if (bytes.Length >= 8 &&
            bytes[0] == 0x89 && bytes[1] == 0x50 && bytes[2] == 0x4E && bytes[3] == 0x47 &&
            bytes[4] == 0x0D && bytes[5] == 0x0A && bytes[6] == 0x1A && bytes[7] == 0x0A)
            return "png";

        if (bytes.Length >= 12 &&
            bytes[0] == (byte)'R' && bytes[1] == (byte)'I' && bytes[2] == (byte)'F' && bytes[3] == (byte)'F' &&
            bytes[8] == (byte)'W' && bytes[9] == (byte)'E' && bytes[10] == (byte)'B' && bytes[11] == (byte)'P')
            return "webp";

        if (bytes.Length >= 12 &&
            bytes[4] == (byte)'f' && bytes[5] == (byte)'t' && bytes[6] == (byte)'y' && bytes[7] == (byte)'p' &&
            ((bytes[8] == (byte)'a' && bytes[9] == (byte)'v' && bytes[10] == (byte)'i' && bytes[11] == (byte)'f') ||
             (bytes[8] == (byte)'a' && bytes[9] == (byte)'v' && bytes[10] == (byte)'i' && bytes[11] == (byte)'s')))
            return "avif";

        return string.Empty;
    }

    public static (int? Width, int? Height) TryReadDimensions(ReadOnlySpan<byte> bytes, string format)
    {
        try
        {
            if (format == "png" && bytes.Length >= 24)
            {
                var w = BinaryPrimitives.ReadInt32BigEndian(bytes[16..20]);
                var h = BinaryPrimitives.ReadInt32BigEndian(bytes[20..24]);
                return (w > 0 ? w : null, h > 0 ? h : null);
            }

            if (format == "jpeg")
            {
                var i = 2;
                while (i + 9 < bytes.Length)
                {
                    if (bytes[i] != 0xFF) { i++; continue; }
                    var marker = bytes[i + 1];
                    if (marker is 0xC0 or 0xC1 or 0xC2)
                    {
                        var h = BinaryPrimitives.ReadUInt16BigEndian(bytes[(i + 5)..(i + 7)]);
                        var w = BinaryPrimitives.ReadUInt16BigEndian(bytes[(i + 7)..(i + 9)]);
                        return (w > 0 ? w : null, h > 0 ? h : null);
                    }
                    if (i + 3 >= bytes.Length) break;
                    var len = BinaryPrimitives.ReadUInt16BigEndian(bytes[(i + 2)..(i + 4)]);
                    if (len < 2) break;
                    i += 2 + len;
                }
            }

            if (format == "webp" && bytes.Length >= 30 &&
                bytes[12] == (byte)'V' && bytes[13] == (byte)'P' && bytes[14] == (byte)'8' && bytes[15] == (byte)'X')
            {
                var w = 1 + (bytes[24] | (bytes[25] << 8) | (bytes[26] << 16));
                var h = 1 + (bytes[27] | (bytes[28] << 8) | (bytes[29] << 16));
                return (w, h);
            }
        }
        catch
        {
            // Ignore malformed headers; caller still keeps null dimensions
        }

        return (null, null);
    }

    public static string ComputeSha256Hex(ReadOnlySpan<byte> bytes)
        => Convert.ToHexString(SHA256.HashData(bytes)).ToLowerInvariant();
}
