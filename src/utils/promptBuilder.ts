import type { AllHubData } from '../types/schemas';
import { analyzeCpBottlenecks } from './cpScoring.ts';

export type QuickPromptTask =
  | 'audit'
  | 'team'
  | 'pack'
  | 'news'
  | 'code'
  | 'parse-img'
  | 'parse-video';

export interface VideoPromptMeta {
  fileName?: string;
  durationSec?: number;
  width?: number;
  height?: number;
  sizeMb?: number;
  keyframeCount?: number;
  checkedScreens?: string[];
}

export function buildAntigravityPrompt(
  task: QuickPromptTask,
  data: AllHubData,
  options: {
    customBudgetVnd?: number;
    customGoal?: string;
    newsDays?: number;
    teamMode?: string;
    videoMeta?: VideoPromptMeta;
  } = {}
): string {
  const { account, roster } = data;
  const top3 = analyzeCpBottlenecks(account, roster)
    .filter((x) => !x.is_warning)
    .slice(0, 3)
    .map((b, i) => `${i + 1}) ${b.title}`)
    .join('; ');

  const activeUnits = roster.characters
    .filter((c) => c.ownership_status === 'in_use')
    .map(
      (c) =>
        `${c.name} (${c.rarity} ${c.stars}★, Trấn: ${c.vibration_arm_owned ? 'Có' : 'Chưa'})`
    )
    .join(', ');

  const header = `[echocalypse-advisor | Server: Global | Nền tảng: ${account.platform_list.join('+')} | Lv.${account.player_level ?? '?'} | CP: ${account.current_cp ? account.current_cp.toLocaleString('vi-VN') : 'Chưa nhập'} | Ưu tiên: ${account.priority_focus}]`;

  switch (task) {
    case 'audit':
      return `${header}
Chạy lệnh: audit
Đội hình đang dùng: ${activeUnits || 'Xem public/data/roster.json'}.
3 nút thắt hiện tại trên app: ${top3}.
Hãy chỉ đọc public/data/account.json và public/data/roster.json, kiểm tra lỗi phân bổ tài nguyên, chốt thứ tự nâng cấp CP tối ưu và xuất lộ trình 7/30 ngày kèm đoạn JSON cập nhật.`;

    case 'team':
      return `${header}
Chạy lệnh: team ${options.teamMode || 'All'}
Đội hình hiện có: ${activeUnits || 'Xem public/data/roster.json'}.
Hãy chỉ đọc public/data/roster.json, public/data/teams.json và public/data/meta_notes.json (bản Global), đề xuất vị trí Hàng trước/Hàng sau, thứ tự hành động, phương án thay tướng và mục tiêu tích banner tiếp theo.`;

    case 'pack': {
      const budget = options.customBudgetVnd ?? account.budget_vnd_event;
      const goal = options.customGoal || 'tối ưu nút thắt đội hình hiện tại';
      return `${header}
Chạy lệnh: pack ${budget} "${goal}"
Ngân sách dự kiến: ${budget.toLocaleString('vi-VN')} VNĐ (Đã chi tháng này: ${account.spent_vnd_current_month.toLocaleString('vi-VN')}/${account.budget_vnd_monthly.toLocaleString('vi-VN')} VNĐ, Joint Bills tồn: ${account.owned_joint_bills}).
Nút thắt đội hình: ${top3}.
Hãy dùng /browser kiểm tra cổng nạp Global (new-topup.gtarcade.com & shop.gtarcade.com game_id=2013002), đối chiếu public/data/packs.json và đặt cạnh nhau 2 kịch bản "Nạp tối ưu" vs "Giữ ngân sách chờ banner sau".`;
    }

    case 'news': {
      const days =
        options.newsDays ?? account.schedule_config.news_lookback_days ?? 7;
      return `${header}
Chạy lệnh: news ${days}
Hãy dùng /browser quét tin tức, banner, bảo trì và sự kiện của Echocalypse: The Scarlet Covenant bản Global trong ${days} ngày gần nhất (ưu tiên echocalypseglobal.gtarcade.com/en/main/news — đọc cả ảnh PNG thông báo cập nhật nếu có, shop.gtarcade.com, pocketgamer.com/echocalypse/codes/). Ghi rõ nguồn nào đọc được / nguồn nào bị chặn đăng nhập, sao lưu backups/ và xuất khối JSON chuẩn để tôi dán nhanh vào Tab 5 trên điện thoại.`;
    }

    case 'code':
      return `${header}
Chạy lệnh: code
Mã đã nhập (${account.redeemed_codes.length}): ${account.redeemed_codes.join(', ') || 'Chưa có'}.
Hãy dùng /browser quét danh sách Gift Code server Global còn hạn mới nhất (loại bỏ mã gắn nhãn SEA và các mã tôi đã nhập ở trên), trả về danh sách gọn để copy + đoạn JSON cập nhật news.json.`;

    case 'parse-img':
      return `${header}
Chạy lệnh: parse-img
Tôi đính kèm ảnh chụp màn hình trong game Echocalypse: The Scarlet Covenant (Global). Hãy trích xuất chính xác thông số (nhân vật/sao/Vibration Arm/hệ thống CP hoặc giá & vật phẩm gói nạp), lập bảng đối chiếu rõ ràng và CHỜ tôi xác nhận "OK" rồi mới sao lưu backups/ và ghi cập nhật vào public/data/*.json.`;

    case 'parse-video': {
      const meta = options.videoMeta;
      const metaLine = meta?.fileName
        ? `Thông tin video đính kèm: "${meta.fileName}" (${meta.durationSec ? `${Math.round(meta.durationSec)}s` : '?s'}, ${meta.width && meta.height ? `${meta.width}×${meta.height}` : 'chưa rõ độ phân giải'}, ${meta.sizeMb ? `${meta.sizeMb.toFixed(1)} MB` : '? MB'}${meta.keyframeCount ? `, kèm ${meta.keyframeCount} ảnh khung hình trích xuất` : ''}).`
        : 'Tôi đính kèm 1 video quay sơ lược toàn bộ tài khoản (Control Room, Đội hình 6 ô & Relics, Kho Cases/Carry, Vibration Arms/Chimera/Elemenos/Affinity/Reactor và Cửa hàng/Túi đồ).';
      const screensLine =
        meta?.checkedScreens && meta.checkedScreens.length > 0
          ? `Các phân đoạn đã quay trong video: ${meta.checkedScreens.join(' | ')}.`
          : '';
      return `${header}
Chạy lệnh: parse-video
${metaLine}${screensLine ? `\n${screensLine}` : ''}
Ngân sách mục tiêu: ${account.budget_vnd_monthly.toLocaleString('vi-VN')} VNĐ/tháng (${account.spending_mode}).
Hãy phân tích chi tiết từng mục xuất hiện trong video theo đúng quy tắc Global:
1. Lập bảng trích xuất dữ liệu (Cấp, CP, Iridimorphite, Joint Bills, danh sách Case/Sao/Gear/Vibration Arm, tiến độ 9 hệ CP, gói shop nếu có). Bất kỳ con số nào lướt nhanh/mờ phải ghi rõ "Chưa xác minh", không tự đoán.
2. Đánh giá thẳng thắn: Ưu điểm hiện tại · Nhược điểm & lỗi dồn tài nguyên · Top 3 nút thắt CP còn thiếu lớn nhất.
3. Đề xuất cách khắc phục cụ thể (đổi vị trí 6 ô, thứ tự ưu tiên nâng cấp, lộ trình 7 ngày & 30 ngày, và khuyến nghị Nạp vs Giữ ngân sách).
4. CHỜ tôi xác nhận "OK" rồi mới sao lưu backups/, cập nhật public/data/*.json và xuất khối JSON chuẩn để tôi dán vào Web App.`;
    }
  }
}
