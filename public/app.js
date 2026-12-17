// State
let selectedFiles = [];
let allKeysData = [];
let currentFilter = "all";
let searchQuery = "";

// Internationalization (i18n) Dictionary
const translations = {
  vi: {
    notificationsNav: "Thông báo",
    notificationsTitle: "Webhook & Telegram",
    notificationsDesc: "Nhận thông báo khi có key mới, key bị ban hoặc đổi trạng thái.",
    notificationsAdmin: "Token truy cập",
    notificationsUnlock: "Mở cài đặt",
    notificationsAdminHelp: "Nhập token do admin cấp để tự cấu hình webhook hoặc Telegram riêng.",
    notificationsWebhookEnable: "Bật webhook",
    notificationsTelegramEnable: "Bật Telegram",
    notificationsWebhookToken: "Webhook token (tùy chọn)",
    notificationsHelp: "Bỏ trống token nếu muốn giữ token cũ. Nút test sẽ gửi tin thử theo dữ liệu đang nhập mà chưa lưu. Tạo bot qua @BotFather, nhắn /start hoặc thêm bot vào nhóm với quyền gửi tin.",
    notificationsSave: "Lưu cài đặt",
    notificationsTest: "Gửi thử",
    notificationsSaved: "Đã lưu cài đặt, áp dụng ngay.",
    notificationsLoaded: "Đã mở cài đặt.",
    notificationsSecretSaved: "Đã lưu token — bỏ trống để giữ nguyên",
    notificationsWorking: "Đang xử lý…",
    notificationsUnauthorized: "Token không đúng hoặc đã bị thu hồi.",
    notificationsNoChannels: "Hãy bật ít nhất một kênh trước khi gửi thử.",
    notificationsTestSuccess: "Kết nối ổn",
    notificationsTestFailed: "Kết nối thất bại",
    notificationsAdminTitle: "Quản lý token",
    notificationsPassword: "Mật khẩu quản trị",
    notificationsLogin: "Đăng nhập",
    notificationsLogout: "Đăng xuất",
    notificationsSubscriberName: "Tên người nhận",
    notificationsIssue: "Tạo token",
    notificationsRevoke: "Thu hồi",
    notificationsRevokeConfirm: "Thu hồi token này và ngưng gửi thông báo cho người nhận?",
    notificationsTokenOnce: "Token chỉ hiện một lần duy nhất, hãy sao chép lại ngay.",
    notificationsCopyToken: "Sao chép token",
    notificationsCopied: "Đã sao chép token.",
    notificationsAdminUnauthorized: "Sai mật khẩu hoặc phiên đăng nhập đã hết hạn.",
    notificationsNoTokens: "Chưa có token nào.",
    tableScrollHint: "Vuốt ngang bảng để xem trạng thái và nút tải →",
    connectionError: "Mất kết nối",
    dropHelper: "XML hoặc ZIP · Chọn nhiều file cùng lúc được",
    priorityNote: "Ưu tiên Strong Integrity, hết Strong sẽ tự chuyển sang Device.",
    fileDescription: "Android Attestation · File keybox",
    statTotalHint: "Tổng key đang có trong kho",
    statDeviceHint: "Dùng dự phòng khi hết Strong",
    statStrongHint: "Ưu tiên phát trước",
    scrollTable: "Bảng dữ liệu, cuộn ngang để xem thêm",
    chooseFiles: "Chọn file XML hoặc ZIP",
    skipContent: "Đến nội dung chính",
    viewDocs: "Tài liệu API",
    navSources: "Nguồn",
    navLogs: "Hoạt động",
    logsTitle: "Hoạt động gần đây",
    logsDesc: "10 thay đổi mới nhất trong kho.",
    thLogDate: "Thời gian",
    loadingLogs: "Đang tải...",
    noLogs: "Chưa có hoạt động nào.",
    navRepository: "Kho keybox",
    adminNav: "Quản trị",
    navOverview: "Tổng quan",
    navMenu: "Menu điều hướng",
    navLanguage: "Đổi ngôn ngữ",
    pageIntro: "Kiểm tra chứng chỉ, tải nhanh hoặc chia sẻ keybox ở cùng một chỗ.",
    pageTitle: "Keybox Hub",
    heroRepository: "Xem kho keybox",
    docTitle: "Keybox Hub",
    navSubtitle: "Kho keybox Play Integrity",
    navBtnLoot: "Quét nguồn",
    navBtnRefresh: "Làm mới",
    heroSubtitleText: "Trạng thái hiện tại",
    statusChecking: "Đang kiểm tra...",
    heroConnecting: "Đang kiểm tra trạng thái keybox...",
    metaUpdated: "Cập nhật:",
    metaAutoLoot: "Quét nguồn:",
    metaCycle: "Chu kỳ:",
    metaCycleVal: "Mỗi giờ",
    statStrong: "Strong Integrity",
    statDevice: "Device Integrity",
    statTotal: "Tổng keybox",
    downloadTitle: "Tải keybox",
    downloadDesc: "Lấy nhanh keybox đang hoạt động, đã kiểm tra chứng chỉ với Google.",
    rkpDesc: "Key RKP (Google P-384 root), ưu tiên hàng đầu cho Play Integrity.",
    btnDownloadRkp: "Tải bản RKP",
    hwDesc: "Key tách từ máy thật, có đủ cả cặp khóa EC và RSA.",
    btnDownloadHw: "Tải bản HW",
    downloadBtn: "Tải keybox.xml",
    downloadingKeybox: "Đang tải keybox...",
    downloadedKeybox: "Đã tải ",
    downloadFailed: "Không tải được keybox, thử lại nhé.",
    noProfileKey: "Hiện tạm hết key loại này.",
    copyXmlBtn: "Sao chép XML",
    apiHintDownload: "API cURL:",
    uploadTitle: "Gửi keybox",
    uploadDesc: "Chia sẻ keybox của bạn. Web sẽ tự kiểm tra với Google, bỏ qua bản trùng và giữ bản tốt hơn.",
    tabFile: "Tải file",
    tabUrl: "Từ URL",
    tabText: "Dán XML",
    dropText: "Kéo thả file vào đây hoặc",
    browseText: "chọn từ máy",
    urlPlaceholder: "https://raw.githubusercontent.com/.../keybox.xml",
    urlHelperText: "Web sẽ tải file từ link, tự giải mã (XML/Base64/Specter) và kiểm tra với Google.",
    xmlPlaceholder: "Dán nội dung XML của keybox vào đây (<AndroidAttestation>...)",
    btnUploadSubmit: "Kiểm tra & gửi lên",
    btnClose: "Đóng ✕",
    resultTitle: "Kết quả kiểm tra",
    tableTitle: "Kho keybox",
    tableSubtitle: "Tự cập nhật mỗi giờ. Key nào bị Google thu hồi sẽ bị xóa ngay.",
    searchPlaceholder: "Tìm ID, thiết bị, nguồn…",
    filterAll: "Tất cả",
    btnCheckAll: "Kiểm tra lại hết",
    thId: "ID",
    thDevice: "Device ID",
    thManufacturer: "Hãng",
    thSerial: "Số Serial",
    thAlg: "Thuật toán",
    thStatus: "Trạng thái",
    thSource: "Nguồn",
    thReport: "Báo cáo",
    thUploaded: "Thêm lúc",
    thPurge: "Thời gian xóa",
    thActions: "Thao tác",
    badgeSoftban: "Device (Softban)",
    badgeSoftbanTip: "Bị softban theo Specter Catalog (chỉ đạt Device, không đạt Strong)",
    loadingKeys: "Đang tải danh sách keybox...",
    sourcesTitle: "Nguồn cộng đồng",
    sourcesDesc: "Tự quét mỗi giờ, lọc key hợp lệ và bỏ qua key đã có.",
    btnLootNowTable: "Quét nguồn ngay",
    inputSourceUrlPlaceholder: "Nhập link nguồn mới (VD: https://raw.githubusercontent.com/.../keybox.xml)",
    inputSourceNamePlaceholder: "Tên nguồn (tùy chọn)",
    sourceNamePlaceholder: "Tên nguồn",
    sourceUrlPlaceholder: "https://… hoặc @kenh_telegram",
    sourceSubmitBtn: "Thêm nguồn",
    btnAddSource: "Thêm & quét",
    sourceAdded: "Đã thêm nguồn. Nguồn mới sẽ được quét ở chu kỳ tiếp theo.",
    sourceAddFailed: "Không thêm được nguồn này.",
    thSrcName: "Nguồn",
    thSrcType: "Loại",
    thSrcUrl: "Địa chỉ URL",
    thSrcStatus: "Trạng thái quét",
    thSrcLast: "Quét gần nhất",
    loadingSources: "Đang tải danh sách nguồn...",
    apiCopy: "Sao chép",
    apiCopySuccess: "Đã sao chép lệnh cURL.",
    apiDocsTitle: "Dùng qua API",
    apiDocsDesc: "Gắn thẳng Keybox Hub vào script hoặc module Magisk, KernelSU, TrickyStore của bạn.",
    apiDescDownload: "Tải ngẫu nhiên 1 keybox đang hoạt động (ưu tiên Strong → Device)",
    apiDescLoot: "Quét lại các nguồn bên thứ 3 và lấy key mới (bỏ qua key trùng)",
    apiDescUpload: "Gửi 1 file, nhiều file, file ZIP hoặc link URL (tự bỏ qua bản trùng)",
    apiDescStatus: "Xem trạng thái kho và danh sách metadata keybox (tên, link tải, RKP, chứng chỉ)",
    apiDescReport: "Báo key bị hạ xuống Device (cần access token, chuyển trạng thái ngay)",
    footerText: "Keybox Hub · Kiểm tra CRL & quét nguồn mỗi giờ · Tự xóa key bị thu hồi",
    btnCopy: "Copy",
    btnDownloadRow: "Tải",
    btnReportDevice: "Báo Device",
    normalStatus: "Bình thường",
    purgeIn: "Xóa sau ~",
    pendingPurge: "Chờ xóa",
    aboutToPurge: "Sắp xóa",
    noValidKey: "Hiện chưa có key nào",
    noKeysFound: "Không có keybox nào khớp với tìm kiếm hiện tại.",
    noKeysInDb: "Kho hiện đang trống. Bạn có thể gửi key lên hoặc đợi đợt quét nguồn kế tiếp.",
    copiedXmlToast: "Đã sao chép XML vào clipboard",
    copiedIdToast: "Đã sao chép: ",
    connError: "Không kết nối được với máy chủ",
    reportConfirm: "Xác nhận báo keybox #",
    reportConfirmSuffix: " chỉ còn đạt Device Integrity? Key sẽ chuyển sang trạng thái Device ngay.",
    reportSuccess: "Đã ghi nhận báo cáo",
    lootFinishedToast: "Đã quét xong các nguồn",
    lootAddedText: "Thêm mới:",
    lootSkippedText: "Trùng:",
    recheckedGoogleToast: "Đã kiểm tra lại toàn bộ với Google",
    statusStrongDesc: "Kho đang có key Strong Integrity. Tải xuống sẽ ưu tiên phát các key này trước.",
    statusDeviceDesc: "Hiện tạm hết key Strong. Bạn vẫn có thể tải key Device Integrity dùng tạm.",
    statusBannedDesc: "Hiện chưa có key nào dùng được. Hãy gửi thêm key hoặc đợi quét nguồn mới.",
    selectFilePrompt: "Hãy chọn file XML hoặc ZIP trước",
    enterXmlPrompt: "Hãy dán nội dung XML vào trước",
    enterUrlPrompt: "Hãy nhập link URL của keybox",
    checkingGoogle: "Đang kiểm tra với Google...",
    uploadSuccess: "Đã thêm keybox vào kho",
    uploadFailed: "Keybox không hợp lệ",
    addingSource: "Đang thêm...",
    navRepair: "Sửa file keybox",
    repairTitle: "Sửa file keybox",
    repairDesc: "Sắp lại thứ tự chuỗi chứng chỉ, thêm Google Root nếu thiếu và chuẩn hóa PEM để chạy ổn trên TrickyStore, KernelSU, APatch.",
    repairTabUpload: "Chọn file (XML / TXT)",
    repairTabPaste: "Dán XML / PEM",
    repairDropText: "Kéo thả file keybox bị lỗi vào đây",
    repairXmlPlaceholder: "Dán nội dung XML/PEM cần sửa tại đây...",
    btnRepairSubmit: "Sửa & chuẩn hóa",
    repairSuccessBadge: "Đã sửa xong",
    repairAppliedTitle: "Đã tự động sửa:",
    repairPreviewTitle: "File sau khi sửa (keybox.xml)",
    downloadRepairedBtn: "Tải keybox.xml đã sửa",
    apiDescRepair: "Sửa & chuẩn hóa keybox (sắp chuỗi chứng chỉ, bù Google Root, chuẩn PEM 64 ký tự)",
    repairingStatus: "Đang xử lý...",
    repairSuccessToast: "Đã sửa và chuẩn hóa xong",
    repairNoContentPrompt: "Hãy chọn file hoặc dán nội dung keybox cần sửa",
    themeAuto: "Tự động",
    themeLight: "Sáng",
    themeDark: "Tối",
    themeAutoToast: "Giao diện: Tự động theo máy",
    themeLightToast: "Giao diện: Sáng",
    themeDarkToast: "Giao diện: Tối",
    themeToggleTitleAuto: "Giao diện: Tự động (bấm để đổi)",
    themeToggleTitleLight: "Giao diện: Sáng (bấm để đổi)",
    themeToggleTitleDark: "Giao diện: Tối (bấm để đổi)",
    adblockTitle: "Ủng hộ duy trì server",
    adblockDesc: "Web chạy miễn phí và duy trì server nhờ quảng cáo. Nếu tiện, bạn tắt chặn quảng cáo để ủng hộ nhé.",
    adblockTurnedOff: "Đã tắt chặn quảng cáo",
    adblockSkip: "Để sau"
  },
  en: {
    notificationsNav: "Notifications",
    notificationsTitle: "Webhook & Telegram",
    notificationsDesc: "Get a ping when keys are added, revoked, or change status.",
    notificationsAdmin: "Access token",
    notificationsUnlock: "Unlock",
    notificationsAdminHelp: "Enter an admin-issued token to save your own webhook or Telegram target.",
    notificationsWebhookEnable: "Enable webhook",
    notificationsTelegramEnable: "Enable Telegram",
    notificationsWebhookToken: "Webhook token (optional)",
    notificationsHelp: "Leave token fields blank to keep what's already saved. Test sends a sample alert using your current inputs without saving. Create a bot via @BotFather, send /start or add it to your group with message permissions.",
    notificationsSave: "Save settings",
    notificationsTest: "Send test",
    notificationsSaved: "Settings saved and active right away.",
    notificationsLoaded: "Settings unlocked.",
    notificationsSecretSaved: "Token saved — leave blank to keep it",
    notificationsWorking: "Working…",
    notificationsUnauthorized: "Invalid or revoked access token.",
    notificationsNoChannels: "Turn on at least one channel before testing.",
    notificationsTestSuccess: "Looks good — test delivered",
    notificationsTestFailed: "Test delivery failed",
    notificationsAdminTitle: "Manage access tokens",
    notificationsPassword: "Admin password",
    notificationsLogin: "Sign in",
    notificationsLogout: "Sign out",
    notificationsSubscriberName: "Recipient name",
    notificationsIssue: "Create token",
    notificationsRevoke: "Revoke",
    notificationsRevokeConfirm: "Revoke this token and stop alerts for this recipient?",
    notificationsTokenOnce: "This token is only shown once — copy it now.",
    notificationsCopyToken: "Copy token",
    notificationsCopied: "Token copied.",
    notificationsAdminUnauthorized: "Wrong password or session expired.",
    notificationsNoTokens: "No tokens created yet.",
    tableScrollHint: "Scroll sideways to see status and actions →",
    connectionError: "Connection lost",
    dropHelper: "XML or ZIP · Multiple files supported",
    priorityNote: "Strong Integrity first, Device as fallback.",
    fileDescription: "Android Attestation · Keybox file",
    statTotalHint: "All keys currently stored",
    statDeviceHint: "Fallback when Strong runs out",
    statStrongHint: "Served first",
    scrollTable: "Data table, scroll horizontally for more",
    chooseFiles: "Choose XML or ZIP files",
    skipContent: "Skip to main content",
    viewDocs: "API docs",
    navSources: "Sources",
    navLogs: "Activity",
    logsTitle: "Recent activity",
    logsDesc: "Latest 10 events across the pool.",
    thLogDate: "Time",
    loadingLogs: "Loading...",
    noLogs: "No activity yet.",
    navRepository: "Keyboxes",
    adminNav: "Admin",
    navOverview: "Overview",
    navMenu: "Navigation menu",
    navLanguage: "Switch language",
    pageIntro: "Check certificates, grab a working keybox, or share yours in one place.",
    pageTitle: "Keybox Hub",
    heroRepository: "Browse keyboxes",
    docTitle: "Keybox Hub",
    navSubtitle: "Play Integrity Keybox Pool",
    navBtnLoot: "Scan sources",
    navBtnRefresh: "Refresh",
    heroSubtitleText: "Current status",
    statusChecking: "Checking...",
    heroConnecting: "Checking keybox pool status...",
    metaUpdated: "Updated:",
    metaAutoLoot: "Last scan:",
    metaCycle: "Schedule:",
    metaCycleVal: "Hourly",
    statStrong: "Strong Integrity",
    statDevice: "Device Integrity",
    statTotal: "Total keyboxes",
    downloadTitle: "Download keybox",
    downloadDesc: "Grab a verified keybox that's currently passing Google checks.",
    rkpDesc: "Remote Provisioned Key (Google P-384 root), best pick for Play Integrity.",
    btnDownloadRkp: "Get RKP",
    hwDesc: "OEM hardware keybox with both EC and RSA keypairs.",
    btnDownloadHw: "Get HW",
    downloadBtn: "Download keybox.xml",
    downloadingKeybox: "Downloading keybox...",
    downloadedKeybox: "Downloaded ",
    downloadFailed: "Couldn't download keybox. Please try again.",
    noProfileKey: "No keys available for this profile right now.",
    copyXmlBtn: "Copy XML",
    apiHintDownload: "API cURL:",
    uploadTitle: "Share a keybox",
    uploadDesc: "Contribute your keybox. Verified against Google, duplicates skipped, better chains kept.",
    tabFile: "Upload file",
    tabUrl: "From URL",
    tabText: "Paste XML",
    dropText: "Drop XML or ZIP files here or",
    browseText: "browse your device",
    urlPlaceholder: "https://raw.githubusercontent.com/.../keybox.xml",
    urlHelperText: "Fetches from the URL, decodes XML/Base64/Specter formats, and checks against Google.",
    xmlPlaceholder: "Paste keybox XML here (<AndroidAttestation>...)",
    btnUploadSubmit: "Verify & upload",
    btnClose: "Close ✕",
    resultTitle: "Check result",
    tableTitle: "Keybox pool",
    tableSubtitle: "Checked every hour. Any key revoked by Google is removed right away.",
    searchPlaceholder: "Search ID, device, source…",
    filterAll: "All",
    btnCheckAll: "Recheck all",
    thId: "ID",
    thDevice: "Device ID",
    thManufacturer: "Manufacturer",
    thSerial: "Serial",
    thAlg: "Algorithm",
    thStatus: "Status",
    thSource: "Source",
    thReport: "Reports",
    thUploaded: "Added",
    thPurge: "Purge time",
    thActions: "Actions",
    badgeSoftban: "Device (Softban)",
    badgeSoftbanTip: "Softbanned per Specter Catalog (Device only, won't pass Strong)",
    loadingKeys: "Loading keyboxes...",
    sourcesTitle: "Community sources",
    sourcesDesc: "Polled hourly for valid keys, skipping duplicates automatically.",
    btnLootNowTable: "Scan now",
    inputSourceUrlPlaceholder: "Source URL (e.g. https://raw.githubusercontent.com/.../keybox.xml)",
    inputSourceNamePlaceholder: "Source name (optional)",
    sourceNamePlaceholder: "Source name",
    sourceUrlPlaceholder: "https://… or @channel",
    sourceSubmitBtn: "Add source",
    btnAddSource: "Add & scan",
    sourceAdded: "Source added. It'll be picked up on the next scan.",
    sourceAddFailed: "Couldn't add that source.",
    thSrcName: "Source",
    thSrcType: "Type",
    thSrcUrl: "URL",
    thSrcStatus: "Last result",
    thSrcLast: "Last checked",
    loadingSources: "Loading sources...",
    apiCopy: "Copy",
    apiCopySuccess: "Copied cURL command.",
    apiDocsTitle: "Use via API",
    apiDocsDesc: "Hook Keybox Hub straight into your scripts or Magisk, KernelSU, and TrickyStore modules.",
    apiDescDownload: "Grab a random working keybox.xml (Strong first, then Device)",
    apiDescLoot: "Scan 3rd-party sources and import valid keys (skips duplicates)",
    apiDescUpload: "Upload XML, ZIP, or a URL (checks with Google and skips duplicates)",
    apiDescStatus: "Get pool counts and metadata for available keyboxes",
    apiDescReport: "Flag a key as Device-only (requires access token)",
    footerText: "Keybox Hub · Hourly CRL checks & source scans · Revoked keys removed right away",
    btnCopy: "Copy",
    btnDownloadRow: "Download",
    btnReportDevice: "Report Device",
    normalStatus: "Healthy",
    purgeIn: "Purge in ~",
    pendingPurge: "Pending purge",
    aboutToPurge: "Purging soon",
    noValidKey: "No working keys right now",
    noKeysFound: "No keyboxes match your search.",
    noKeysInDb: "No keyboxes in the pool yet. Upload one or wait for the next source scan.",
    copiedXmlToast: "Copied XML to clipboard",
    copiedIdToast: "Copied: ",
    connError: "Couldn't reach the server",
    reportConfirm: "Mark keybox #",
    reportConfirmSuffix: " as Device Integrity only? It will switch to Device status right away.",
    reportSuccess: "Report saved",
    lootFinishedToast: "Source scan finished",
    lootAddedText: "Added:",
    lootSkippedText: "Skipped:",
    recheckedGoogleToast: "Rechecked everything against Google",
    statusStrongDesc: "Strong Integrity keyboxes are ready. Downloads will serve Strong keys first.",
    statusDeviceDesc: "Out of Strong keys right now — Device Integrity keyboxes are still available.",
    statusBannedDesc: "No working keyboxes at the moment. Upload one or wait for the next source scan.",
    selectFilePrompt: "Pick an XML or ZIP file first",
    enterXmlPrompt: "Paste some XML content first",
    enterUrlPrompt: "Enter a keybox URL first",
    checkingGoogle: "Checking with Google...",
    uploadSuccess: "Added to the pool",
    uploadFailed: "Verification failed",
    addingSource: "Adding...",
    navRepair: "Fix keybox",
    repairTitle: "Fix a broken keybox",
    repairDesc: "Reorders certificate chains, adds missing Google Root CAs, and normalizes PEM formatting for TrickyStore, KernelSU, and APatch.",
    repairTabUpload: "Upload file (XML / TXT)",
    repairTabPaste: "Paste XML / PEM",
    repairDropText: "Drop your broken keybox file here",
    repairXmlPlaceholder: "Paste XML or PEM content to fix here...",
    btnRepairSubmit: "Fix & normalize",
    repairSuccessBadge: "Fixed",
    repairAppliedTitle: "What got fixed:",
    repairPreviewTitle: "Fixed output (keybox.xml)",
    downloadRepairedBtn: "Download fixed keybox.xml",
    apiDescRepair: "Fix & normalize a keybox (chain order, Google Root CA, 64-char PEM)",
    repairingStatus: "Fixing...",
    repairSuccessToast: "Keybox fixed and normalized",
    repairNoContentPrompt: "Choose a file or paste keybox content first",
    themeAuto: "Auto",
    themeLight: "Light",
    themeDark: "Dark",
    themeAutoToast: "Theme: Auto (system)",
    themeLightToast: "Theme: Light",
    themeDarkToast: "Theme: Dark",
    themeToggleTitleAuto: "Theme: Auto (click to switch)",
    themeToggleTitleLight: "Theme: Light (click to switch)",
    themeToggleTitleDark: "Theme: Dark (click to switch)",
    adblockTitle: "Help keep the server running",
    adblockDesc: "This site is free and kept running by ads. If it helps you out, consider pausing your ad blocker.",
    adblockTurnedOff: "Ad blocker paused",
    adblockSkip: "Maybe later"
  }
};

let currentLang = localStorage.getItem("keybox_lang") || (navigator.language?.startsWith("vi") ? "vi" : "en");

function t(key) {
  return translations[currentLang]?.[key] || translations.vi[key] || key;
}

function applyLanguage(lang) {
  currentLang = lang;
  localStorage.setItem("keybox_lang", lang);
  document.documentElement.lang = lang;

  // Update button label
  const langLabel = document.getElementById("lang-label");
  if (langLabel) {
    langLabel.textContent = lang === "vi" ? "EN" : "VI";
  }

  // Update all elements with data-i18n
  document.querySelectorAll("[data-i18n]").forEach(el => {
    const key = el.dataset.i18n;
    if (translations[lang]?.[key]) {
      el.innerHTML = translations[lang][key];
    }
  });

  document.querySelectorAll('[data-i18n-aria]').forEach(el => {
    el.setAttribute('aria-label', t(el.dataset.i18nAria));
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    el.placeholder = t(el.dataset.i18nPlaceholder);
  });
  [['btn-refresh', 'navBtnRefresh']].forEach(([id, key]) => {
    const el = document.getElementById(id);
    el.title = t(key);
    el.setAttribute('aria-label', t(key));
  });

  // Update inputs with placeholder
  const searchInput = document.getElementById("table-search-input");
  if (searchInput) searchInput.placeholder = t("searchPlaceholder");

  const urlInput = document.getElementById("keybox-url-input");
  if (urlInput) urlInput.placeholder = t("urlPlaceholder");

  const xmlInput = document.getElementById("xml-text-input");
  if (xmlInput) xmlInput.placeholder = t("xmlPlaceholder");

  const newSourceUrl = document.getElementById("input-new-source-url");
  if (newSourceUrl) newSourceUrl.placeholder = t("inputSourceUrlPlaceholder");

  const newSourceName = document.getElementById("input-new-source-name");
  if (newSourceName) newSourceName.placeholder = t("inputSourceNamePlaceholder");

  // Re-render UI
  updateThemeToggleUI();
  loadStatus();
  renderKeysTable();
  loadSources();
  loadLogs();
}

function escapeHTML(v) {
  return String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// Toast Notification Utility
function showToast(message, type = "info", duration = 3800) {
  const container = document.getElementById("toast-container");
  if (!container) return;

  const toast = document.createElement("div");
  toast.className = `toast toast-${type}`;

  let iconSvg = '';
  if (type === "success") {
    iconSvg = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#10b981" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
  } else if (type === "error") {
    iconSvg = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#f43f5e" stroke-width="2.5"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>`;
  } else {
    iconSvg = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#38bdf8" stroke-width="2.5"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>`;
  }

  toast.innerHTML = `
    <div style="flex-shrink:0; display:flex; align-items:center;">${iconSvg}</div>
    <div class="toast-msg" style="flex:1; line-height:1.4;"></div>
    <button class="toast-close" style="background:transparent; border:none; color:var(--text-dim); cursor:pointer; font-size:1.1rem; line-height:1; padding:2px;">&times;</button>
  `;
  toast.querySelector(".toast-msg").textContent = message;
  toast.querySelector(".toast-close").addEventListener("click", () => toast.remove());

  container.appendChild(toast);

  setTimeout(() => {
    toast.classList.add("fade-out");
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

// Elements
const systemStatusBadge = document.getElementById("system-status-badge");
const systemStatusText = document.getElementById("system-status-text");
const systemStatusDesc = document.getElementById("system-status-desc");
const lastUpdatedTime = document.getElementById("last-updated-time");
const lastLootedTime = document.getElementById("last-looted-time");

const statStrong = document.getElementById("stat-strong");
const statDevice = document.getElementById("stat-device");
const statTotal = document.getElementById("stat-total");

const keysTableBody = document.getElementById("keys-table-body");
const sourcesTableBody = document.getElementById("sources-table-body");
const tableSearchInput = document.getElementById("table-search-input");
const filterPills = document.querySelectorAll(".filter-pill");

const btnLangToggle = document.getElementById("btn-lang-toggle");
const btnRefresh = document.getElementById("btn-refresh");
const btnCopyXml = document.getElementById("btn-copy-xml");

const dropZone = document.getElementById("drop-zone");
const fileInput = document.getElementById("file-input");
const fileNameDisplay = document.getElementById("file-name-display");
const xmlTextInput = document.getElementById("xml-text-input");
const keyboxUrlInput = document.getElementById("keybox-url-input");
const btnSubmitUpload = document.getElementById("btn-submit-upload");
const uploadStatus = document.getElementById("upload-status");


const analysisResultPanel = document.getElementById("analysis-result-panel");
const analysisResultBody = document.getElementById("analysis-result-body");
const btnCloseResult = document.getElementById("btn-close-result");

// Theme switcher toggle
const btnThemeToggle = document.getElementById("btn-theme-toggle");

function updateThemeToggleUI(mode) {
  const btn = document.getElementById("btn-theme-toggle");
  const label = document.getElementById("theme-label");
  const icon = document.getElementById("theme-icon");
  if (!btn || !label || !icon) return;

  const activeMode = mode || (window.KeyboxTheme ? window.KeyboxTheme.getMode() : localStorage.getItem("keybox_theme") || "auto");

  if (activeMode === "light") {
    label.textContent = t("themeLight");
    btn.title = t("themeToggleTitleLight");
    btn.setAttribute("aria-label", t("themeToggleTitleLight"));
    icon.innerHTML = '<circle cx="12" cy="12" r="4"></circle><line x1="12" y1="2" x2="12" y2="4"></line><line x1="12" y1="20" x2="12" y2="22"></line><line x1="4.93" y1="4.93" x2="6.34" y2="6.34"></line><line x1="17.66" y1="17.66" x2="19.07" y2="19.07"></line><line x1="2" y1="12" x2="4" y2="12"></line><line x1="20" y1="12" x2="22" y2="12"></line><line x1="4.93" y1="19.07" x2="6.34" y2="17.66"></line><line x1="17.66" y1="6.34" x2="19.07" y2="4.93"></line>';
  } else if (activeMode === "dark") {
    label.textContent = t("themeDark");
    btn.title = t("themeToggleTitleDark");
    btn.setAttribute("aria-label", t("themeToggleTitleDark"));
    icon.innerHTML = '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>';
  } else {
    label.textContent = t("themeAuto");
    btn.title = t("themeToggleTitleAuto");
    btn.setAttribute("aria-label", t("themeToggleTitleAuto"));
    icon.innerHTML = '<rect x="2" y="3" width="20" height="14" rx="2"></rect><line x1="8" y1="21" x2="16" y2="21"></line><line x1="12" y1="17" x2="12" y2="21"></line>';
  }
}

if (btnThemeToggle) {
  btnThemeToggle.addEventListener("click", () => {
    const nextMode = window.KeyboxTheme ? window.KeyboxTheme.cycle() : 'auto';
    updateThemeToggleUI(nextMode);
    const toastKey = nextMode === "light" ? "themeLightToast" : nextMode === "dark" ? "themeDarkToast" : "themeAutoToast";
    showToast(t(toastKey), "info", 2000);
  });
}

window.addEventListener("keybox-theme-change", (e) => {
  updateThemeToggleUI(e.detail?.mode);
});
updateThemeToggleUI();

// Language switcher toggle
if (btnLangToggle) {
  btnLangToggle.addEventListener("click", () => {
    const nextLang = currentLang === "vi" ? "en" : "vi";
    applyLanguage(nextLang);
    showToast(nextLang === "en" ? "Switched to English" : "Đã đổi sang tiếng Việt", "info", 2000);
  });
}

// Tab switching
const tabButtons = document.querySelectorAll(".tab-btn");
const tabContents = {
  file: document.getElementById("tab-file"),
  text: document.getElementById("tab-text"),
  url: document.getElementById("tab-url")
};

let activeTab = "file";

tabButtons.forEach(btn => {
  btn.addEventListener("click", () => {
    tabButtons.forEach(b => {
      b.classList.remove("active");
      b.setAttribute('aria-selected', 'false');
      b.tabIndex = -1;
    });
    btn.setAttribute('aria-selected', 'true');
    btn.tabIndex = 0;
    btn.classList.add("active");
    activeTab = btn.dataset.tab;
    
    Object.keys(tabContents).forEach(k => {
      if (k === activeTab) {
        tabContents[k]?.classList.remove("hidden");
      } else {
        tabContents[k]?.classList.add("hidden");
      }
    });
  });
});

tabButtons.forEach((btn, index) => {
  btn.addEventListener('keydown', event => {
    let next;
    if (event.key === 'ArrowRight') next = (index + 1) % tabButtons.length;
    if (event.key === 'ArrowLeft') next = (index + tabButtons.length - 1) % tabButtons.length;
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = tabButtons.length - 1;
    if (next === undefined) return;
    event.preventDefault();
    tabButtons[next].focus();
    tabButtons[next].click();
  });
});

// Format timestamp
function formatTime(isoString) {
  if (!isoString) return "---";
  try {
    const d = new Date(isoString);
    const locale = currentLang === "vi" ? "vi-VN" : "en-US";
    return d.toLocaleString(locale, {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit"
    });
  } catch {
    return isoString;
  }
}

function triggerBlobDownload(xmlText, filename = "keybox.xml") {
  const blob = new Blob([xmlText], { type: "application/xml;charset=utf-8" });
  const blobUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = blobUrl;
  a.download = filename;
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 2000);
}

async function downloadKeyboxFromLink(linkEl) {
  if (!linkEl || linkEl.dataset.busy === "1") return;
  if (linkEl.classList.contains("disabled") || !linkEl.getAttribute("href")) {
    showToast(t("noProfileKey"), "info", 3000);
    return;
  }
  const primaryUrl = linkEl.href;
  const fallbackUrl = linkEl.dataset.fallbackUrl || "";
  const filename = linkEl.dataset.filename || linkEl.getAttribute("download") || "keybox.xml";
  linkEl.dataset.busy = "1";
  linkEl.setAttribute("aria-busy", "true");
  try {
    let res = null;
    try {
      const candidate = await fetch(primaryUrl, { mode: "cors" });
      if (candidate.ok) res = candidate;
    } catch {}

    if (!res && fallbackUrl && fallbackUrl !== primaryUrl) {
      const fallback = await fetch(fallbackUrl, { cache: "no-store" });
      if (fallback.ok) res = fallback;
    }

    if (!res) {
      throw new Error("Download unavailable");
    }
    const xmlText = await res.text();
    if (!xmlText.includes("<AndroidAttestation")) {
      throw new Error("Invalid keybox response");
    }
    triggerBlobDownload(xmlText, filename);
    showToast(`${t("downloadedKeybox")}${filename}`, "success", 2600);
  } catch (err) {
    console.error("Download failed:", err);
    showToast(t("downloadFailed"), "error");
    if (fallbackUrl) window.location.assign(fallbackUrl);
  } finally {
    delete linkEl.dataset.busy;
    linkEl.removeAttribute("aria-busy");
  }
}

document.addEventListener("click", (e) => {
  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const link = e.target.closest("#btn-download-main, #btn-download-rkp, #btn-download-hw, .js-key-download");
  if (!link) return;
  e.preventDefault();
  void downloadKeyboxFromLink(link);
});

// Fetch and render System Status
async function loadStatus() {
  try {
    const res = await fetch("/api/status?ts=" + Date.now(), {
      headers: { "Cache-Control": "no-cache", "Pragma": "no-cache" }
    });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const data = await res.json();

    systemStatusBadge.className = `status-badge status-${data.status}`;
    systemStatusText.textContent = (data.status === "strong" || data.status === "device") ? data.status.toUpperCase() : t("noValidKey");

    if (data.status === "strong") {
      systemStatusDesc.textContent = t("statusStrongDesc");
    } else if (data.status === "device") {
      systemStatusDesc.textContent = t("statusDeviceDesc");
    } else {
      systemStatusDesc.textContent = t("statusBannedDesc");
    }

    lastUpdatedTime.textContent = formatTime(data.last_updated);
    if (lastLootedTime) {
      lastLootedTime.textContent = data.last_looted_at ? formatTime(data.last_looted_at) : "---";
    }

    statStrong.textContent = data.strong_count || 0;
    statDevice.textContent = data.device_count || 0;
    statTotal.textContent = data.total_keys || 0;

    const btnDownloadMain = document.getElementById("btn-download-main");
    if (data.total_valid === 0) {
      btnDownloadMain.classList.add("disabled");
      btnDownloadMain.setAttribute('aria-disabled', 'true');
      btnDownloadMain.removeAttribute('href');
      btnCopyXml.disabled = true;
      btnDownloadMain.style.opacity = "0.5";
      btnDownloadMain.style.pointerEvents = "auto";
      btnDownloadMain.style.cursor = "not-allowed";
      btnDownloadMain.textContent = t("noValidKey");
    } else {
      btnDownloadMain.classList.remove("disabled");
      btnDownloadMain.setAttribute('aria-disabled', 'false');
      btnDownloadMain.href = '/api/download';
      btnDownloadMain.dataset.fallbackUrl = '/api/download?direct=1';
      btnDownloadMain.dataset.filename = 'keybox.xml';
      btnCopyXml.disabled = false;
      btnDownloadMain.style.opacity = "1";
      btnDownloadMain.style.pointerEvents = "auto";
      btnDownloadMain.style.cursor = "";
      const countLabel = data.strong_count > 0 
        ? ` (${data.strong_count} Strong)` 
        : ` (${data.device_count} Device)`;
      btnDownloadMain.innerHTML = `
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
          <polyline points="7 10 12 15 17 10"></polyline>
          <line x1="12" y1="15" x2="12" y2="3"></line>
        </svg>
        ${t("downloadBtn")}${countLabel}
      `;
    }

    const btnRkp = document.getElementById("btn-download-rkp");
    if (btnRkp) {
      if ((data.total_rkp_valid || 0) > 0) {
        btnRkp.classList.remove("disabled");
        btnRkp.setAttribute("aria-disabled", "false");
        btnRkp.style.pointerEvents = "auto";
        btnRkp.style.cursor = "";
        btnRkp.style.opacity = "1";
        btnRkp.href = "/api/download?profile=rkp";
        btnRkp.dataset.fallbackUrl = "/api/download?profile=rkp&direct=1";
        btnRkp.dataset.filename = "keybox_rkp.xml";
      } else {
        btnRkp.classList.add("disabled");
        btnRkp.setAttribute("aria-disabled", "true");
        btnRkp.style.pointerEvents = "auto";
        btnRkp.style.cursor = "not-allowed";
        btnRkp.style.opacity = "0.5";
        btnRkp.removeAttribute("href");
      }
    }

    const btnHw = document.getElementById("btn-download-hw");
    if (btnHw) {
      if ((data.total_hw_valid || 0) > 0) {
        btnHw.classList.remove("disabled");
        btnHw.setAttribute("aria-disabled", "false");
        btnHw.style.pointerEvents = "auto";
        btnHw.style.cursor = "";
        btnHw.style.opacity = "1";
        btnHw.href = "/api/download?profile=hw";
        btnHw.dataset.fallbackUrl = "/api/download?profile=hw&direct=1";
        btnHw.dataset.filename = "keybox_hw.xml";
      } else {
        btnHw.classList.add("disabled");
        btnHw.setAttribute("aria-disabled", "true");
        btnHw.style.pointerEvents = "auto";
        btnHw.style.cursor = "not-allowed";
        btnHw.style.opacity = "0.5";
        btnHw.removeAttribute("href");
      }
    }
  } catch (err) {
    console.error("Error loading status:", err);
    systemStatusBadge.className = 'status-badge status-error';
    systemStatusText.textContent = t('connectionError');
    systemStatusDesc.textContent = t("connError") + ": " + err.message;
  }
}

// Render Keybox Table with filter and search
function renderKeysTable() {
  if (!keysTableBody) return;

  const filtered = allKeysData.filter(k => {
    if (currentFilter !== "all" && k.status !== currentFilter) {
      return false;
    }
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const dev = (k.device_id || "").toLowerCase();
      const alg = (k.algorithm || "").toLowerCase();
      const id = String(k.id);
      const src = (k.source || "").toLowerCase();
      const serial = (k.primary_serial || (k.serials && k.serials.join(" ")) || "").toLowerCase();
      const mfr = (k.manufacturer || "").toLowerCase();
      if (!dev.includes(q) && !alg.includes(q) && !id.includes(q) && !src.includes(q) && !serial.includes(q) && !mfr.includes(q)) {
        return false;
      }
    }
    return true;
  });

  document.getElementById('keys-count').textContent = `${filtered.length} / ${allKeysData.length}`;
  if (filtered.length === 0) {
    const emptyMsg = allKeysData.length === 0 ? t("noKeysInDb") : t("noKeysFound");
    keysTableBody.innerHTML = `
      <tr>
        <td colspan="10" class="text-center py-4" style="color:var(--text-dim);">${emptyMsg}</td>
      </tr>
    `;
    return;
  }

  keysTableBody.innerHTML = filtered.map(k => {
    const isStrong = k.status === "strong";
    const isDevice = k.status === "device";
    const badgeClass = isStrong ? "badge-strong" : (isDevice ? "badge-device" : "badge-banned");

    let statusBadge = `<span class="badge-tag ${badgeClass}">${escapeHTML(k.status)}</span>`;
    if (k.is_softbanned) {
      statusBadge = `<span class="badge-tag badge-softban" title="${t("badgeSoftbanTip")}">
        <svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.2" style="margin-right:2px; vertical-align:text-top;">
          <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
          <line x1="12" y1="9" x2="12" y2="13"></line>
          <line x1="12" y1="17" x2="12.01" y2="17"></line>
        </svg>
        ${t("badgeSoftban")}
      </span>`;
    }

    let sourceBadge = `<span class="badge-tag badge-device">${escapeHTML(k.source || "User")}</span>`;
    if (k.source?.includes("Specter")) {
      sourceBadge = `<span class="badge-tag badge-strong" title="${escapeHTML(k.source)}">${escapeHTML(k.source)}</span>`;
    } else if (k.source?.startsWith("http")) {
      sourceBadge = `<span class="badge-tag badge-device" title="${escapeHTML(k.source)}">URL Link</span>`;
    }

    const fullSerial = k.primary_serial || (k.serials && k.serials[0]) || "";
    const shortSerial = fullSerial.length > 16 
      ? `${fullSerial.slice(0, 8)}…${fullSerial.slice(-6)}` 
      : (fullSerial || "—");

    const serialCell = fullSerial ? `
      <td>
        <div style="display:flex; align-items:center; gap:6px;">
          <code style="font-size:11px;" title="${escapeHTML(fullSerial)}">${escapeHTML(shortSerial)}</code>
          <button class="btn btn-secondary btn-micro" title="Copy Serial" data-copy="${escapeHTML(fullSerial)}">
            ${t("btnCopy")}
          </button>
        </div>
      </td>
    ` : `<td><span style="color:var(--text-dim);">—</span></td>`;

    return `
      <tr>
        <td><strong>#${Number(k.id)}</strong></td>
        <td>
          <div style="display:flex; align-items:center; gap:6px;">
            <span title="${escapeHTML(k.device_id)}"><strong>${escapeHTML(k.device_id || "N/A")}</strong></span>
            <button class="btn btn-secondary btn-micro" title="Copy Device ID" data-copy="${escapeHTML(k.device_id)}">
              ${t("btnCopy")}
            </button>
          </div>
        </td>
        <td>${k.manufacturer ? `<small>${escapeHTML(k.manufacturer)}</small>` : '<span style="color:var(--text-dim);">—</span>'}</td>
        ${serialCell}
        <td>
          <code>${escapeHTML(k.algorithm || "rsa")}</code>
          ${k.is_rkp ? '<span class="badge-tag badge-rkp" style="margin-left:4px;" title="Remote Key Provisioning (RKP: EC Key & Google EC Root CA)">RKP</span>' : ''}
        </td>
        <td>${statusBadge}</td>
        <td><small>${sourceBadge}</small></td>
        <td>
          <span>${k.report_count}</span>
          ${k.report_count >= 1 ? '<small class="text-warning"> (Device)</small>' : ''}
        </td>
        <td><small>${formatTime(k.uploaded_at)}</small></td>
        <td>
          <div class="table-actions">
            <a href="/api/download?id=${Number(k.id)}" data-fallback-url="/api/download?id=${Number(k.id)}&direct=1" data-filename="keybox_${Number(k.id)}.xml" class="btn btn-secondary btn-sm js-key-download" download="keybox_${Number(k.id)}.xml" title="Download XML">
              ${t("btnDownloadRow")}
            </a>
            <button class="btn btn-secondary btn-sm" data-copy-xml="${Number(k.id)}" title="Copy XML to Clipboard">
              XML
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join("");
}

keysTableBody.addEventListener("click", e => {
  const b = e.target.closest("[data-copy-xml]");
  if (b && b.dataset.copyXml) {
    copyKeyXml(Number(b.dataset.copyXml));
  }
});

// Fetch Key list from server
async function loadKeys() {
  try {
    const res = await fetch("/api/keys?ts=" + Date.now(), {
      headers: { "Cache-Control": "no-cache", "Pragma": "no-cache" }
    });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const data = await res.json();
    allKeysData = (data.keys || []).filter(k => k.status !== "banned");
    renderKeysTable();
  } catch (err) {
    console.error("Error loading keys:", err);
    keysTableBody.innerHTML = `
      <tr>
        <td colspan="10" class="text-center py-4 text-danger">${t("connError")}: ${escapeHTML(err.message)}</td>
      </tr>
    `;
  }
}

// Filter pills interaction
filterPills.forEach(pill => {
  pill.setAttribute("aria-pressed", String(pill.classList.contains("active")));
  pill.addEventListener("click", () => {
    filterPills.forEach(p => { p.classList.remove("active"); p.setAttribute('aria-pressed', 'false'); });
    pill.setAttribute('aria-pressed', 'true');
    pill.classList.add("active");
    currentFilter = pill.dataset.filter;
    renderKeysTable();
  });
});

// Search input interaction
if (tableSearchInput) {
  tableSearchInput.addEventListener("input", (e) => {
    searchQuery = e.target.value.trim();
    renderKeysTable();
  });
}

// Submit a community source without starting an immediate scan.
const sourceForm = document.getElementById("source-form");
if (sourceForm) {
  sourceForm.addEventListener("submit", async event => {
    event.preventDefault();
    const submit = document.getElementById("source-submit");
    const name = document.getElementById("source-name").value.trim();
    const url = document.getElementById("source-url").value.trim();
    const type = document.getElementById("source-type").value;
    submit.disabled = true;
    try {
      const res = await fetch("/api/sources", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, url, type })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t("sourceAddFailed"));
      sourceForm.reset();
      showToast(t("sourceAdded"), "success");
      await loadSources();
    } catch (err) {
      showToast(err.message || t("connError"), "error");
    } finally {
      submit.disabled = false;
    }
  });
}

// Fetch and render recent system-wide key events
async function loadLogs() {
  const tbody = document.getElementById("logs-table-body");
  if (!tbody) return;
  try {
    const res = await fetch("/api/logs?ts=" + Date.now(), {
      headers: { "Cache-Control": "no-cache", "Pragma": "no-cache" }
    });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const data = await res.json();
    const logs = data.logs || [];
    tbody.innerHTML = logs.length ? logs.map(log => `
      <tr>
        <td><code>${escapeHTML(log.device_id)}</code></td>
        <td><code>${escapeHTML(log.serial || "—")}</code></td>
        <td><span class="badge-tag badge-${log.status === "added" ? "strong" : log.status === "device" || log.status === "expired" ? "device" : "banned"}">${escapeHTML(log.status)}</span></td>
        <td><small>${formatTime(log.created_at)}</small></td>
      </tr>
    `).join("") : `<tr><td colspan="4" class="text-center py-3" style="color:var(--text-dim);">${t("noLogs")}</td></tr>`;
  } catch (err) {
    console.error("Could not load logs:", err);
    tbody.innerHTML = `<tr><td colspan="4" class="text-center py-3 text-danger">${t("connError")}: ${escapeHTML(err.message)}</td></tr>`;
  }
}

// Fetch and render 3rd-party Sources
async function loadSources() {
  const tbody = document.getElementById("sources-table-body");
  if (!tbody) return;
  try {
    const res = await fetch("/api/sources?ts=" + Date.now(), {
      headers: { "Cache-Control": "no-cache", "Pragma": "no-cache" }
    });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const data = await res.json();
    const sources = data.sources || [];

    if (sources.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" class="text-center py-3" style="color:var(--text-dim);">${currentLang === "vi" ? "Chưa có nguồn nào." : "No sources yet."}</td></tr>`;
      return;
    }

    tbody.innerHTML = sources.map(s => {
      let safeUrl = "";
      try {
        const parsedUrl = new URL(s.url);
        if (parsedUrl.protocol === "https:" && !parsedUrl.username && !parsedUrl.password) safeUrl = parsedUrl.href;
      } catch {}
      const safeName = escapeHTML(s.name);
      const safeType = escapeHTML(s.type);
      const safeUrlText = escapeHTML(s.url);
      const safeStatus = escapeHTML(s.last_status || "---");
      return `
      <tr>
        <td><strong>${safeName}</strong></td>
        <td><code>${safeType}</code></td>
        <td><small>${safeUrl ? `<a href="${escapeHTML(safeUrl)}" target="_blank" rel="noopener" style="color:var(--text-muted); word-break:break-all;">${safeUrlText}</a>` : safeUrlText}</small></td>
        <td><small class="${s.last_status?.includes('OK') ? 'text-success' : 'text-dim'}">${safeStatus}</small></td>
        <td><small>${formatTime(s.last_fetched_at)}</small></td>
      </tr>
    `;
    }).join("");
  } catch (err) {
    console.error("Could not load sources:", err);
    tbody.innerHTML = `<tr><td colspan="5" class="text-center py-3 text-danger">${t("connError")}: ${err.message}</td></tr>`;
  }
}

// Copy plain text utility
window.copyText = async function(text, successMessage) {
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    const displayTxt = text.length > 45 ? text.substring(0, 42) + "..." : text;
    showToast(successMessage ?? `${t("copiedIdToast")}"${displayTxt}"`, "success");
  } catch {
    showToast(currentLang === "vi" ? "Không sao chép được" : "Couldn't copy text", "error");
  }
};

// Global click delegation for [data-copy]
document.addEventListener("click", e => {
  const b = e.target.closest("[data-copy]");
  if (b && b.dataset.copy !== undefined) {
    copyText(b.dataset.copy);
  }
});

document.querySelectorAll(".api-copy-btn").forEach(button => {
  const snippet = button.closest(".api-endpoint-card").querySelector(".api-snippet-block code");
  button.addEventListener("click", () => copyText(snippet.textContent, t("apiCopySuccess")));
});

// Copy XML of a specific key
window.copyKeyXml = async function(id) {
  try {
    const res = await fetch(`/api/download?id=${id}&format=json`);
    if (!res.ok) throw new Error("Keybox not found");
    const data = await res.json();
    if (!data.xml) throw new Error("XML content empty");
    await navigator.clipboard.writeText(data.xml);
    showToast(currentLang === "vi" ? `Đã sao chép XML keybox #${id}` : `Copied XML for keybox #${id}`, "success");
  } catch (err) {
    showToast(`Error: ${err.message}`, "error");
  }
};

// Report Keybox
window.reportKey = async function(id) {
  if (!confirm(`${t("reportConfirm")}${id}${t("reportConfirmSuffix")}`)) {
    return;
  }

  try {
    const res = await fetch("/api/report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id })
    });
    const data = await res.json();

    if (data.success) {
      showToast(data.message || t("reportSuccess"), "success");
      await loadStatus();
      await loadKeys();
    } else {
      showToast(data.error || "Failed to submit report.", "error");
    }
  } catch (err) {
    showToast(t("connError") + ": " + err.message, "error");
  }
};

// Copy random XML to clipboard
btnCopyXml.addEventListener("click", async () => {
  try {
    btnCopyXml.textContent = "...";
    const res = await fetch("/api/download?format=json&ts=" + Date.now());
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.message || err.error || t("noValidKey"));
    }
    const data = await res.json();
    if (!data.xml) throw new Error("Keybox XML empty");

    await navigator.clipboard.writeText(data.xml);
    showToast(t("copiedXmlToast"), "success");
    btnCopyXml.textContent = currentLang === "vi" ? "Đã sao chép!" : "Copied!";
    setTimeout(() => {
      btnCopyXml.innerHTML = `
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2">
          <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
        </svg>
        <span>${t("copyXmlBtn")}</span>
      `;
    }, 2500);
  } catch (err) {
    showToast("Error: " + err.message, "error");
    btnCopyXml.textContent = t("copyXmlBtn");
  }
});

// Drop zone interactions
dropZone.addEventListener("click", () => fileInput.click());
dropZone.addEventListener('keydown', event => {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    fileInput.click();
  }
});
dropZone.addEventListener("dragover", (e) => {
  e.preventDefault();
  dropZone.classList.add("drag-over");
});
dropZone.addEventListener("dragleave", () => dropZone.classList.remove("drag-over"));
dropZone.addEventListener("drop", (e) => {
  e.preventDefault();
  dropZone.classList.remove("drag-over");
  if (e.dataTransfer.files.length > 0) {
    handleFilesSelected(Array.from(e.dataTransfer.files));
  }
});

fileInput.addEventListener("change", () => {
  if (fileInput.files.length > 0) {
    handleFilesSelected(Array.from(fileInput.files));
  }
});

function handleFilesSelected(files) {
  selectedFiles = files;
  const label = currentLang === "vi" ? "Đã chọn:" : "Selected:";
  if (files.length === 1) {
    fileNameDisplay.textContent = `${label} ${files[0].name} (${(files[0].size / 1024).toFixed(1)} KB)`;
  } else {
    fileNameDisplay.textContent = `${label} ${files.length} files (${files.map(f => f.name).slice(0, 3).join(", ")}${files.length > 3 ? "..." : ""})`;
  }
}

// Upload Submission
btnSubmitUpload.addEventListener("click", async () => {
  let bodyData = null;
  let headers = {};

  if (activeTab === "file") {
    if (!selectedFiles || selectedFiles.length === 0) {
      uploadStatus.innerHTML = `<span class="text-danger">${t("selectFilePrompt")}</span>`;
      showToast(t("selectFilePrompt"), "error");
      return;
    }
    const formData = new FormData();
    for (const f of selectedFiles) {
      formData.append("files", f);
    }
    bodyData = formData;
  } else if (activeTab === "text") {
    const text = xmlTextInput.value.trim();
    if (!text) {
      uploadStatus.innerHTML = `<span class="text-danger">${t("enterXmlPrompt")}</span>`;
      showToast(t("enterXmlPrompt"), "error");
      return;
    }
    bodyData = JSON.stringify({ xml: text });
    headers["Content-Type"] = "application/json";
  } else if (activeTab === "url") {
    const url = keyboxUrlInput.value.trim();
    if (!url) {
      uploadStatus.innerHTML = `<span class="text-danger">${t("enterUrlPrompt")}</span>`;
      showToast(t("enterUrlPrompt"), "error");
      return;
    }
    bodyData = JSON.stringify({ url });
    headers["Content-Type"] = "application/json";
  }

  btnSubmitUpload.disabled = true;
  btnSubmitUpload.textContent = t("checkingGoogle");
  uploadStatus.innerHTML = `<span class="text-muted">${t("checkingGoogle")}</span>`;

  try {
    const res = await fetch("/api/upload", {
      method: "POST",
      headers,
      body: bodyData
    });

    const result = await res.json();
    displayAnalysisResult(result);

    const added = result.newly_added || 0;
    const skipped = result.skipped_count || 0;
    const rejected = result.rejected_count ?? result.banned_count ?? 0;
    const counts = currentLang === "vi"
      ? `Mới: ${added}, trùng: ${skipped}, loại: ${rejected}`
      : `Added: ${added}, skipped: ${skipped}, rejected: ${rejected}`;
    const reasons = [...(result.analysis?.errors || []), ...(result.results || []).map(r => r.error).filter(Boolean)];
    const reasonText = reasons.length ? ` ${[...new Set(reasons)].slice(0, 3).join("; ")}` : "";

    if (!res.ok || !result.success) {
      const msg = (result.error || result.message || t("uploadFailed")) + (result.error ? reasonText : "") + (rejected ? ` (${counts})` : "");
      showToast(msg, "error");
      uploadStatus.innerHTML = `<span class="text-danger">${escapeHTML(msg)}</span>`;
    } else {
      const msg = `${result.message || t("uploadSuccess")} (${counts})`;
      if (rejected > 0 || added === 0) {
        showToast(msg, "info", 6000);
        uploadStatus.innerHTML = `<span class="text-warning">${escapeHTML(msg)}</span>`;
      } else {
        showToast(msg, "success", 4500);
        uploadStatus.innerHTML = `<span class="text-success">${escapeHTML(msg)}</span>`;
      }
      if (rejected === 0) {
        selectedFiles = [];
        fileInput.value = "";
        fileNameDisplay.textContent = "";
        xmlTextInput.value = "";
        if (keyboxUrlInput) keyboxUrlInput.value = "";
      }
      await loadStatus();
      await loadKeys();
    }
  } catch (err) {
    showToast(t("connError") + ": " + err.message, "error");
    uploadStatus.innerHTML = `<span class="text-danger">${escapeHTML(err.message)}</span>`;
  } finally {
    btnSubmitUpload.disabled = false;
    btnSubmitUpload.innerHTML = `
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M12 5v14M5 12h14"></path>
      </svg>
      <span>${t("btnUploadSubmit")}</span>
    `;
  }
});

function displayAnalysisResult(data) {
  analysisResultPanel.classList.remove("hidden");

  // Batch upload results
  if (data.results && data.results.length > 1) {
    let html = `
      <div style="margin-bottom:16px;">
        <h4 style="font-size:1.05rem; font-weight:700;">
          ${currentLang === "vi" ? `Kết quả xử lý (${data.newly_added || 0} mới, ${data.skipped_count || 0} trùng, ${data.rejected_count ?? data.banned_count ?? 0} loại / ${data.total_processed} file)` : `Batch results (${data.newly_added || 0} added, ${data.skipped_count || 0} skipped, ${data.rejected_count ?? data.banned_count ?? 0} rejected of ${data.total_processed})`}
        </h4>
        <p class="text-muted" style="font-size:0.88rem; margin-top:4px;">${escapeHTML(data.message)}</p>
      </div>
      <div class="table-responsive">
        <table class="data-table">
          <thead>
            <tr>
              <th>${currentLang === "vi" ? "File / Link" : "File / Link"}</th>
              <th>${t("thDevice")}</th>
              <th>${t("thAlg")}</th>
              <th>${t("thStatus")}</th>
              <th>${currentLang === "vi" ? "Ghi chú" : "Details"}</th>
            </tr>
          </thead>
          <tbody>
    `;

    for (const item of data.results) {
      const isStrong = item.status === "strong";
      const isDevice = item.status === "device";
      const isSkipped = item.skipped;
      const isRejected = !isSkipped && (item.success === false || item.status === "invalid" || item.status === "banned" || !!item.error);
      const badgeClass = isRejected ? "badge-banned" : (isSkipped ? "badge-device" : (isStrong ? "badge-strong" : (isDevice ? "badge-device" : "badge-banned")));
      const statusText = isSkipped ? (currentLang === "vi" ? "TRÙNG (BỎ QUA)" : "DUPLICATE") : (isRejected ? (currentLang === "vi" ? "LOẠI" : "REJECTED") : (item.status || "ERROR"));
      const reasons = [item.error, ...(item.analysis?.errors || [])].filter(Boolean);
      const detail = reasons.length ? [...new Set(reasons)].join("; ") : (item.message || "OK");

      html += `
        <tr>
          <td><code>${escapeHTML(item.filename)}</code></td>
          <td>${escapeHTML(item.deviceId || "N/A")}</td>
          <td>${escapeHTML(item.algorithm || "N/A")}</td>
          <td><span class="badge-tag ${badgeClass}">${statusText}</span></td>
          <td><small>${escapeHTML(detail)}</small></td>
        </tr>
      `;
    }

    html += `
          </tbody>
        </table>
      </div>
    `;

    analysisResultBody.innerHTML = html;
    analysisResultPanel.scrollIntoView({ behavior: "smooth" });
    return;
  }

  // Single file result
  const item = data.results ? data.results[0] : data;
  if (!item || (!item.analysis && !item.error)) {
    analysisResultBody.innerHTML = `<p class="text-danger">${escapeHTML(data.error || "No analysis available.")}</p>`;
    return;
  }

  const isSkipped = item.skipped;
  const isRejected = !isSkipped && (item.success === false || item.status === "invalid" || item.status === "banned" || !!item.error);
  const overall = isRejected ? "fail" : (item.analysis?.overall || (item.success ? "pass" : "fail"));
  const overallBadge = isSkipped ? `<span class="badge-tag badge-device">${currentLang === "vi" ? "TRÙNG (BỎ QUA)" : "DUPLICATE (SKIPPED)"}</span>`
                     : (overall === "pass" ? `<span class="badge-tag badge-strong">${currentLang === "vi" ? "HỢP LỆ" : "PASS"}</span>` 
                     : (overall === "warn" ? `<span class="badge-tag badge-device">${currentLang === "vi" ? "CẢNH BÁO" : "WARN"}</span>` 
                     : `<span class="badge-tag badge-banned">${currentLang === "vi" ? "LỖI / THU HỒI" : "FAIL / REVOKED"}</span>`));

  let html = `
    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px; flex-wrap:wrap; gap:10px;">
      <div>
        <strong>${currentLang === "vi" ? "Kết quả:" : "Result:"}</strong> ${overallBadge}
        <span style="margin-left: 14px;"><strong>${currentLang === "vi" ? "Trạng thái:" : "Status:"}</strong> <span class="badge-tag badge-${item.status === "strong" || item.status === "device" ? item.status : "banned"}">${escapeHTML(item.status || "invalid")}</span></span>
      </div>
      <div><strong>Device ID:</strong> <code>${escapeHTML(item.deviceId || "N/A")}</code></div>
    </div>
  `;

  if (item.message) {
    html += `<div class="result-item text-primary"><strong>${currentLang === "vi" ? "Ghi chú:" : "Message:"}</strong> ${escapeHTML(item.message)}</div>`;
  }

  if (item.error) {
    html += `<div class="result-item text-danger"><strong>${currentLang === "vi" ? "Lỗi:" : "Error:"}</strong> ${escapeHTML(item.error)}</div>`;
  }

  if (item.analysis?.errors?.length) {
    html += `
      <div class="result-item text-danger">
        <strong>${currentLang === "vi" ? "Lỗi chứng chỉ:" : "Errors:"}</strong>
        <ul>${item.analysis.errors.map(e => `<li>${escapeHTML(e)}</li>`).join("")}</ul>
      </div>
    `;
  }

  if (item.analysis?.warnings?.length) {
    html += `
      <div class="result-item text-warning">
        <strong>${currentLang === "vi" ? "Cảnh báo:" : "Warnings:"}</strong>
        <ul>${item.analysis.warnings.map(w => `<li>${escapeHTML(w)}</li>`).join("")}</ul>
      </div>
    `;
  }

  analysisResultBody.innerHTML = html;
  analysisResultPanel.scrollIntoView({ behavior: "smooth" });
}

btnCloseResult.addEventListener("click", () => {
  analysisResultPanel.classList.add("hidden");
});

// Check Now Trigger
btnRefresh.addEventListener("click", async () => {
  const icon = btnRefresh.querySelector(".refresh-icon");
  if (icon) icon.classList.add("spin-icon");
  try {
    await Promise.all([loadStatus(), loadKeys(), loadSources()]);
    showToast(currentLang === "vi" ? "Đã cập nhật lại dữ liệu." : "Refreshed.", "info", 2000);
  } finally {
    setTimeout(() => {
      if (icon) icon.classList.remove("spin-icon");
    }, 600);
  }
});

// ==========================================
// KEYBOX REPAIR & NORMALIZATION ENGINE UI
// ==========================================
let repairSelectedFile = null;
let repairActiveTab = "upload";
let lastRepairedXml = "";

const repairTabUpload = document.getElementById("repair-tab-upload");
const repairTabPaste = document.getElementById("repair-tab-paste");
const repairContentUpload = document.getElementById("repair-content-upload");
const repairContentPaste = document.getElementById("repair-content-paste");
const repairDropZone = document.getElementById("repair-drop-zone");
const repairFileInput = document.getElementById("repair-file-input");
const repairFileNameDisplay = document.getElementById("repair-file-name-display");
const repairTextInput = document.getElementById("repair-text-input");
const btnSubmitRepair = document.getElementById("btn-submit-repair");
const repairStatus = document.getElementById("repair-status");
const repairOutputPanel = document.getElementById("repair-output-panel");
const repairFixesCount = document.getElementById("repair-fixes-count");
const repairDeviceId = document.getElementById("repair-device-id");
const repairFixesList = document.getElementById("repair-fixes-list");
const repairXmlCode = document.getElementById("repair-xml-code");
const btnCopyRepairedXml = document.getElementById("btn-copy-repaired-xml");
const btnDownloadRepairedXml = document.getElementById("btn-download-repaired-xml");

// Tab switching for Repair
if (repairTabUpload && repairTabPaste) {
  repairTabUpload.addEventListener("click", () => {
    repairActiveTab = "upload";
    repairTabUpload.classList.add("active");
    repairTabUpload.setAttribute("aria-selected", "true");
    repairTabPaste.classList.remove("active");
    repairTabPaste.setAttribute("aria-selected", "false");
    repairContentUpload?.classList.remove("hidden");
    repairContentPaste?.classList.add("hidden");
  });

  repairTabPaste.addEventListener("click", () => {
    repairActiveTab = "paste";
    repairTabPaste.classList.add("active");
    repairTabPaste.setAttribute("aria-selected", "true");
    repairTabUpload.classList.remove("active");
    repairTabUpload.setAttribute("aria-selected", "false");
    repairContentPaste?.classList.remove("hidden");
    repairContentUpload?.classList.add("hidden");
  });
}

// File drop zone for repair
if (repairDropZone && repairFileInput) {
  repairDropZone.addEventListener("click", () => repairFileInput.click());

  repairDropZone.addEventListener("dragover", (e) => {
    e.preventDefault();
    repairDropZone.classList.add("drag-over");
  });

  repairDropZone.addEventListener("dragleave", () => {
    repairDropZone.classList.remove("drag-over");
  });

  repairDropZone.addEventListener("drop", (e) => {
    e.preventDefault();
    repairDropZone.classList.remove("drag-over");
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      repairSelectedFile = e.dataTransfer.files[0];
      if (repairFileNameDisplay) {
        repairFileNameDisplay.textContent = `✓ ${repairSelectedFile.name} (${(repairSelectedFile.size / 1024).toFixed(1)} KB)`;
      }
    }
  });

  repairFileInput.addEventListener("change", (e) => {
    if (e.target.files && e.target.files[0]) {
      repairSelectedFile = e.target.files[0];
      if (repairFileNameDisplay) {
        repairFileNameDisplay.textContent = `✓ ${repairSelectedFile.name} (${(repairSelectedFile.size / 1024).toFixed(1)} KB)`;
      }
    }
  });
}

// Submit Repair
if (btnSubmitRepair) {
  btnSubmitRepair.addEventListener("click", async () => {
    let bodyData = null;
    let headers = {};

    if (repairActiveTab === "upload") {
      if (!repairSelectedFile) {
        repairStatus.innerHTML = `<span class="text-danger">${t("repairNoContentPrompt")}</span>`;
        showToast(t("repairNoContentPrompt"), "error");
        return;
      }
      const formData = new FormData();
      formData.append("file", repairSelectedFile);
      bodyData = formData;
    } else {
      const text = repairTextInput ? repairTextInput.value.trim() : "";
      if (!text) {
        repairStatus.innerHTML = `<span class="text-danger">${t("repairNoContentPrompt")}</span>`;
        showToast(t("repairNoContentPrompt"), "error");
        return;
      }
      bodyData = JSON.stringify({ xml: text });
      headers["Content-Type"] = "application/json";
    }

    btnSubmitRepair.disabled = true;
    btnSubmitRepair.textContent = t("repairingStatus");
    repairStatus.innerHTML = `<span class="text-muted">${t("repairingStatus")}</span>`;

    try {
      const res = await fetch("/api/repair", {
        method: "POST",
        headers,
        body: bodyData
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error || "Repair failed");
      }

      lastRepairedXml = data.repairedXml;
      const an = data.analysis;
      const anBad = an && (an.overall === "fail" || data.status === "invalid" || data.status === "banned");
      const anText = an ? (currentLang === "vi" ? ` Chứng chỉ: ${an.overall || data.status || "?"}.` : ` Certificate check: ${an.overall || data.status || "?"}.`) : "";
      const anErr = (an?.errors || []).slice(0, 3).join("; ");
      repairStatus.innerHTML = `<span class="${anBad ? "text-warning" : "text-success"}">${escapeHTML(t("repairSuccessToast") + anText + (anErr ? " " + anErr : ""))}</span>`;
      showToast(t("repairSuccessToast") + anText, anBad ? "info" : "success", anBad ? 6000 : undefined);

      // Update fixes list
      if (repairFixesCount) {
        repairFixesCount.textContent = currentLang === "vi" 
          ? `Đã sửa ${data.fixesApplied?.length || 0} mục`
          : `Fixed ${data.fixesApplied?.length || 0} item(s)`;
      }
      if (repairDeviceId) {
        repairDeviceId.textContent = `Device: ${data.deviceId || 'N/A'}`;
      }

      if (repairFixesList) {
        repairFixesList.innerHTML = (data.fixesApplied || []).map(f => `<li>${escapeHTML(f)}</li>`).join("");
      }

      if (repairXmlCode) {
        repairXmlCode.textContent = data.repairedXml;
      }

      if (repairOutputPanel) {
        repairOutputPanel.classList.remove("hidden");
        repairOutputPanel.scrollIntoView({ behavior: "smooth" });
      }
    } catch (err) {
      repairStatus.innerHTML = `<span class="text-danger">${escapeHTML(err.message)}</span>`;
      showToast(`${t("connError")}: ${err.message}`, "error");
    } finally {
      btnSubmitRepair.disabled = false;
      btnSubmitRepair.innerHTML = `
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"></path>
        </svg>
        <span>${t("btnRepairSubmit")}</span>
      `;
    }
  });
}

// Copy Repaired XML
if (btnCopyRepairedXml) {
  btnCopyRepairedXml.addEventListener("click", async () => {
    if (!lastRepairedXml) return;
    try {
      await navigator.clipboard.writeText(lastRepairedXml);
      showToast(t("copiedXmlToast"), "success");
    } catch (err) {
      showToast(err.message, "error");
    }
  });
}

// Download Repaired XML
if (btnDownloadRepairedXml) {
  btnDownloadRepairedXml.addEventListener("click", () => {
    if (!lastRepairedXml) return;
    triggerBlobDownload(lastRepairedXml, "keybox.xml");
    showToast(currentLang === "vi" ? "Đã tải file keybox.xml sau khi sửa." : "Downloaded fixed keybox.xml.", "success");
  });
}

// Initial load & Setup Language
applyLanguage(currentLang);
loadKeys();
const navbar = document.querySelector('.navbar');
const navMenu = navbar.querySelector('.nav-menu-toggle');
const navPanel = navbar.querySelector('.nav-panel');
const navLinks = navPanel.querySelectorAll('.nav-links a[href^="#"]');
const narrowNav = matchMedia('(max-width: 1200px)');
const mobileNav = matchMedia('(max-width: 767px)');

function closeNavMenu(returnFocus = false) {
  if (navMenu.getAttribute('aria-expanded') !== 'true') return;
  navMenu.setAttribute('aria-expanded', 'false');
  if (returnFocus) navMenu.focus({ preventScroll: true });
}

navMenu.addEventListener('click', () => {
  const open = navMenu.getAttribute('aria-expanded') === 'true';
  navMenu.setAttribute('aria-expanded', String(!open));
});
navPanel.addEventListener('click', event => {
  if (event.target.closest('.nav-links a')) closeNavMenu(true);
});
document.addEventListener('click', event => {
  if (!navbar.contains(event.target)) closeNavMenu();
});
navbar.addEventListener('keydown', event => {
  if (event.key === 'Escape') closeNavMenu(true);
});
narrowNav.addEventListener('change', () => closeNavMenu());
mobileNav.addEventListener('change', () => closeNavMenu());

function updateNavigation() {
  const compact = window.scrollY > 96;
  if (navbar.classList.contains('is-compact') !== compact) {
    const focused = document.activeElement;
    navbar.classList.toggle('is-compact', compact);
    closeNavMenu();
    if (compact && narrowNav.matches && navPanel.contains(focused)) navMenu.focus({ preventScroll: true });
    if (!compact && !mobileNav.matches && focused === navMenu) navLinks[0].focus({ preventScroll: true });
  }
  let active = '#overview';
  navLinks.forEach(link => {
    const section = document.querySelector(link.getAttribute('href'));
    if (section && section.getBoundingClientRect().top <= 160) active = link.getAttribute('href');
  });
  navLinks.forEach(link => {
    const selected = link.getAttribute('href') === active;
    link.classList.toggle('active', selected);
    if (selected) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
}
window.addEventListener('scroll', updateNavigation, { passive: true });
updateNavigation();
let refreshTimer;
function setRefreshInterval(seconds) {
  clearInterval(refreshTimer);
  refreshTimer = setInterval(() => {
    loadStatus();
    loadKeys();
    loadSources();
    loadLogs();
  }, seconds * 1000);
}
setRefreshInterval(60);
window.addEventListener('keybox-settings', event => {
  setRefreshInterval(event.detail.intervals.browser_seconds);
  const cycle = document.querySelector('[data-i18n="metaCycleVal"]');
  if (cycle) {
    delete cycle.dataset.i18n;
    cycle.textContent = currentLang === 'vi' ? 'Theo lịch quản trị' : 'Admin schedule';
  }
});

function initAdblockDetection() {
  if (sessionStorage.getItem('keybox_adblock_dismissed') === '1') return;

  function showModal() {
    if (document.getElementById('adblock-modal') || sessionStorage.getItem('keybox_adblock_dismissed') === '1') return;
    const backdrop = document.createElement('div');
    backdrop.id = 'adblock-modal';
    backdrop.className = 'adblock-modal-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-labelledby', 'adblock-modal-title');

    backdrop.innerHTML = `
      <div class="adblock-modal-card">
        <div class="adblock-icon-wrap" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
          </svg>
        </div>
        <h2 id="adblock-modal-title" class="adblock-title" data-i18n="adblockTitle">${t('adblockTitle')}</h2>
        <p class="adblock-message" data-i18n="adblockDesc">${t('adblockDesc')}</p>
        <div class="adblock-actions">
          <button type="button" class="adblock-btn-confirm" id="btn-adblock-confirm">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5">
              <polyline points="20 6 9 17 4 12"></polyline>
            </svg>
            <span data-i18n="adblockTurnedOff">${t('adblockTurnedOff')}</span>
          </button>
          <button type="button" class="adblock-btn-skip" id="btn-adblock-skip">
            <span data-i18n="adblockSkip">${t('adblockSkip')}</span>
          </button>
        </div>
      </div>
    `;

    document.body.append(backdrop);
    requestAnimationFrame(() => {
      backdrop.classList.add('show');
    });

    document.getElementById('btn-adblock-confirm')?.addEventListener('click', () => {
      window.location.reload();
    });

    document.getElementById('btn-adblock-skip')?.addEventListener('click', () => {
      sessionStorage.setItem('keybox_adblock_dismissed', '1');
      backdrop.classList.remove('show');
      setTimeout(() => backdrop.remove(), 250);
    });
  }

  setTimeout(async () => {
    let detected = false;

    // Test 1: Bait DOM element with common ad classes
    const bait = document.createElement('div');
    bait.className = 'ad-banner adsbox pub_300x250 pub_300x250m pub_728x90 text-ad textAd text_ad text_ads text-ads text-ad-links';
    bait.style.cssText = 'position:absolute;top:-9999px;left:-9999px;width:1px;height:1px;pointer-events:none;';
    document.body.append(bait);

    const styles = window.getComputedStyle(bait);
    if (
      bait.offsetParent === null ||
      bait.offsetHeight === 0 ||
      styles.display === 'none' ||
      styles.visibility === 'hidden'
    ) {
      detected = true;
    }
    bait.remove();

    // Test 2: Network fetch test to a standard ad network script
    if (!detected) {
      try {
        const req = new Request('https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js', {
          method: 'HEAD',
          mode: 'no-cors',
          cache: 'no-store'
        });
        await fetch(req);
      } catch {
        detected = true;
      }
    }

    if (detected) {
      showModal();
    }
  }, 1500);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initAdblockDetection);
} else {
  initAdblockDetection();
}

