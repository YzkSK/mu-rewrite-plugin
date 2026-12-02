import type { ExportKind } from "./exportForm";

export type Day = "月" | "火" | "水" | "木" | "金" | "土";

export type TimetableEntry = {
  day: Day;
  period: number;
  subject: string;
  teacher: string;
  room: string;
  campus: string;
  code: string;
  credits: number;
};

/** 曜日・時限が決まっていない授業(不定期開講) */
export type TimetableIrregular = { code: string; subject: string; teacher: string; room: string; campus: string; credits: number };

/** credits は学期の合計単位(読めなければ null) */
export type TimetableTerm = { term: 1 | 2 | 3 | 4; entries: TimetableEntry[]; credits: number | null; irregular: TimetableIrregular[] };

export type Timetable = { year: number; terms: TimetableTerm[] };

export type AttendanceKind = "present" | "absent" | "late" | "early" | "official" | "cancelled" | "excluded" | "other" | "none";
/** none は label "" 。date は "10/06" など(無ければ "") */
export type AttendanceMark = { kind: AttendanceKind; label: string; date: string };
export type AttendanceCourse = {
  when: string;
  code: string;
  subject: string;
  teacher: string;
  rate: number | null;
  sessions: AttendanceMark[];
};
export type TermOption = { key: string; label: string };
export type Attendance = { termKey: string; baseDate: string; terms: TermOption[]; courses: AttendanceCourse[]; /** 出力ボタンがある種類 */ exports: ExportKind[] };

/** mark は印のセルの生の文字。online は `*`、inProgress は `※` を含むとき */
export type GradeCourse = {
  mark: string;
  online: boolean;
  inProgress: boolean;
  name: string;
  credits: number | null;
  grade: string;
  gpaTarget: boolean;
  gpaTargetYear: boolean;
  year: number | null;
  term: string;
  teacher: string;
};
/** course が null なら科目分類の見出し。depth は 0 始まり */
export type GradeEntry = { depth: number; name: string; course: GradeCourse | null };
export type GpaRow = { label: string; value: number | null };
export type CreditRow = {
  depth: number;
  name: string;
  required: number | null;
  earned: number | null;
  inProgress: number | null;
  total: number | null;
};
/** 情報画面(学籍・健康診断・個人設定)の共通形。セルは trim して連続空白を 1 つに */
export type InfoGrid = { rows: string[][] };
export type InfoTable = { headers: string[]; rows: string[][] };
export type InfoSection = { title: string; grids: InfoGrid[]; tables: InfoTable[] };
/** photo は学籍情報照会の顔写真(画像の data URI) */
export type InfoPage = { sections: InfoSection[]; photo?: string };
/** 汎用画面: 生きたページの DOM から読んだ、構造に依らない最低限の表現。ref は driver の data-mu-ref */
export type GControl =
  | { kind: "text"; ref: string; label: string; value: string; disabled: boolean }
  | { kind: "textarea"; ref: string; label: string; value: string; disabled: boolean }
  | { kind: "select"; ref: string; label: string; value: string; options: { value: string; label: string }[]; disabled: boolean }
  | { kind: "checkbox"; ref: string; label: string; checked: boolean; disabled: boolean }
  | { kind: "radio"; ref: string; name: string; label: string; value: string; checked: boolean; disabled: boolean }
  /** as: 元の要素が <a> なら "link"、<button> / input なら "button" */
  | { kind: "button"; ref: string; label: string; disabled: boolean; as: "button" | "link" };
export type GCell = { text: string; controls: GControl[] };
/** 文字(ref を持たない)か操作部品(ref を持つ)。kind "text" は両方にあるので、見分けは "ref" in x */
export type GInline = { kind: "text"; text: string } | GControl;
export type GBlock =
  | { kind: "heading"; text: string; level: 1 | 2 | 3 | 4 }
  | { kind: "line"; items: GInline[]; tone?: "notice" }
  | { kind: "tabs"; tabs: { label: string; ref: string; selected: boolean; disabled: boolean }[] }
  | { kind: "fields"; rows: { label: string; text: string; controls: GControl[] }[] }
  | { kind: "table"; headers: string[]; rows: GCell[][] }
  /** 開いているダイアログ。本文の流れに混ぜず、ページの最後に置く */
  | { kind: "dialog"; title: string; blocks: GBlock[] };
export type GenericPage = { blocks: GBlock[] };
/** 掲示板。ref は driver の data-mu-ref(取れなければ "") */
export type NewsItem = {
  title: string;
  category: string;
  source: string;
  /** "2026/10/12" か "" */
  date: string;
  important: boolean;
  isNew: boolean;
  unread: boolean;
  flagged: boolean;
  openRef: string;
  flagRef: string;
  readRef: string;
  /** この行を保存する「更新」(フラグ・既読は更新→確認の OK で初めてサーバーに保存される) */
  updateRef: string;
};
/** moreRef は「すべて表示する」、updateRef はそのグループの「更新」(無ければ "") */
export type NewsGroup = { title: string; description: string; moreRef: string; updateRef: string; items: NewsItem[] };
export type NewsTab = { name: string; ref: string; selected: boolean };
export type NewsDetail = {
  title: string;
  fields: { label: string; text: string; html: string }[];
  flagged: boolean;
  flagRef: string;
  prevRef: string;
  nextRef: string;
  closeRef: string;
  /** 「添付資料を確認」ボタン(添付がない掲示は "") */
  attachRef: string;
  /** 添付ダイアログのファイル(読み直しのとき、詳細と一緒に取る。parse の直後は空) */
  attachments: NewsAttachment[];
};
/** 添付ダイアログの 1 行。ref はそのファイルのダウンロードボタン */
export type NewsAttachment = { name: string; ref: string };
/** groups はグループのタブのときだけ(そのとき items は全部をつないだもの)。empty は「データが存在しません」で行が 0 */
export type NewsPage = {
  tabs: NewsTab[];
  keyword: string;
  course: string;
  keywordRef: string;
  courseRef: string;
  searchRef: string;
  /** 「更新」を押すと出る、ページ共通の確認ダイアログの OK(無ければ "") */
  confirmYesRef: string;
  groups: NewsGroup[] | null;
  items: NewsItem[];
  empty: boolean;
  detail: NewsDetail | null;
};
/** ホーム。date は "2026/10/19" か ""。ref は driver の data-mu-ref(取れなければ "") */
export type HomeNotice = { date: string; title: string; source: string; openRef: string };
export type HomeNoticeTab = { name: string; ref: string; selected: boolean; items: HomeNotice[]; empty: boolean };
/** 日表示の 1 件。plain は授業ではない予定(lessonTitle が無い行)で、title は行の文字 */
export type HomeDayItem = {
  start: string;
  end: string;
  title: string;
  teachers: string[];
  room: string;
  keijiCount: number;
  syllabusRef: string;
  memo: { value: string; inputRef: string; saveRef: string } | null;
  plain: boolean;
};
export type HomeDay = {
  date: string;
  nav: { prevWeek: string; prevDay: string; today: string; nextDay: string; nextWeek: string };
  allDay: { title: string; ref: string }[];
  items: HomeDayItem[];
};
export type HomePage = {
  unreadKeiji: number | null;
  keijiRef: string;
  timetableChangeRef: string;
  notices: HomeNoticeTab[];
  day: HomeDay | null;
  detail: NewsDetail | null;
};
/** 生きたページの入力欄。ref は driver の data-mu-ref(見つからなければ "") */
export type TextField = { ref: string; value: string };
export type SelectField = { ref: string; value: string; options: { value: string; label: string }[] };
export type CheckOption = { label: string; ref: string; checked: boolean };
export type PagerLink = { n: number; ref: string; current: boolean };
/** 一覧の件数と送り。first/prev/next/last の ref は、押せないとき "" */
export type ListPager = {
  total: number;
  page: number;
  pages: number;
  pageLinks: PagerLink[];
  firstRef: string;
  prevRef: string;
  nextRef: string;
  lastRef: string;
  size: SelectField | null;
};
export type ListResult<R> = { pager: ListPager; rows: R[]; empty: boolean };

export type SyllabusRow = { time: string; code: string; title: string; teachers: string; kind: string; terms: string[]; credit: string; openRef: string };
export type SyllabusPage = {
  /** notes は「ふせんを貼った授業一覧」(年度・学期と一覧だけ) */
  mode: "search" | "notes";
  backRef: string;
  year: TextField;
  term: SelectField;
  subject: TextField;
  teacher: TextField;
  keyword: TextField;
  dept: SelectField;
  category: SelectField;
  campus: SelectField;
  days: CheckOption[];
  grades: CheckOption[];
  kinds: CheckOption[];
  periods: CheckOption[];
  searchRef: string;
  clearRef: string;
  noteRef: string;
  /** 検索前は null */
  result: ListResult<SyllabusRow> | null;
  /** 科目を開いている間だけ。検索の画面は下に残る */
  detail: SyllabusDetail | null;
};
/** 詳細の 1 行。section は見出し、head は表の見出し(セルが 2 つ以上)、field は項目名と値(表の行では値が複数) */
export type SyllabusDetailRow = { kind: "section"; title: string } | { kind: "head"; cells: string[] } | { kind: "cells"; cells: string[] } | { kind: "field"; label: string; values: string[] };
export type SyllabusDetail = { title: string; code: string; rows: SyllabusDetailRow[]; noteOn: boolean; noteRef: string; printRef: string; closeRef: string };

/** kind は元の画面の種類 class(zoneJugyo → "jugyo", zoneResOther → "resOther")。start/end は 0:00 からの分、lane は重なったときの段 */
export type RoomBar = { kind: string; text: string; title: string; start: number; end: number; lane: number; openRef: string };
export type RoomRow = { date: string; name: string; capacity: string; infoRef: string; bars: RoomBar[] };
/** 教室の ⓘ。place は「武蔵野6号館5F」、fields は「教室グループ」「収容人数」などの見出しと中身 */
export type RoomInfo = { place: string; fields: { label: string; value: string }[] };
export type RoomLegend ={ kind: string; label: string };
/** 検索後のタイムライン。from/to はタイムラインの時刻(分)。date は「2026/10/24(土)」 */
export type RoomResult = {
  date: string;
  dates: SelectField;
  legend: RoomLegend[];
  from: number;
  to: number;
  rooms: RoomRow[];
};
export type RoomRange = { from: TextField; to: TextField };
export type RoomPage = {
  period: RoomRange;
  targets: CheckOption[];
  /** 空き教室。box は見える枠(操作先)、on は入っているか */
  free: { boxRef: string; on: boolean; time: RoomRange; hour: TextField; minute: TextField } | null;
  days: CheckOption[];
  campus: SelectField;
  building: SelectField;
  floor: SelectField;
  capacity: { regular: RoomRange; exam: RoomRange; entrance: RoomRange };
  /** 一覧に収容人数の列を(表示しない / 表示する)と、その種類(平常時 / 試験時) */
  showCapacity: CheckOption[];
  capacityKind: SelectField;
  searchRef: string;
  clearRef: string;
  /** 検索前は null */
  result: RoomResult | null;
};

export type TeacherRow = { name: string; kana: string; english: string; dept: string; openRef: string };
/** 教員の予定の 1 件。start / end は応答の文字のまま(例 "2026-11-02T18:40:00+09:00")。kind は授業かそれ以外 */
export type TeacherEvent = { start: string; end: string; allDay: boolean; title: string; kind: "class" | "other" };
/** ホームの月表示の予定。holiday = 祝日、event = 大学の行事、notice = 掲示、class = 授業 */
export type HomeEvent = { start: string; end: string; allDay: boolean; title: string; kind: "holiday" | "event" | "notice" | "class" | "other" };
export type TeacherSearch = { name: TextField; sort: SelectField; ascending: boolean; toggleRef: string; clearRef: string; searchRef: string };
/** 検索欄(search)・一覧(list)・選んだ教員の予定の入れ物の id(scheduleId、無ければ "")のうち、いま画面にあるもの */
export type TeacherSchedulePage = {
  teacher: string;
  search: TeacherSearch | null;
  list: ListResult<TeacherRow> | null;
  scheduleId: string;
  backRef: string;
};
/** ホームの履修授業の 1 件。inputName / saveId は、メモを部分更新で送るための欄の name とボタンの id */
export type CourseListItem = {
  title: string;
  slots: { weekday: string; period: number }[];
  teachers: string[];
  room: string;
  notices: { date: string; title: string }[];
  memo: { value: string; inputName: string; saveId: string } | null;
  /** シラバス照会ボタンの id(無ければ "") */
  syllabusId: string;
};
/** 授業の引き出しの中身。見つからなかった部分は null か空 */
export type CourseDetail = {
  title: string;
  code: string;
  slots: CourseListItem["slots"];
  teachers: string[];
  room: string;
  attendance: AttendanceCourse | null;
  notices: CourseListItem["notices"];
  memo: string | null;
};

/** loaded: 中身を読み込み済み(押しても通信しない) */
export type SettingsTab = { label: string; ref: string; active: boolean; loaded: boolean };
/** 表の 1 行。select は先頭の選択の枠(無ければ ref が空)、cells は残りの列(枠が入っている列は ref がある) */
export type SettingsRow = { select: CheckOption; cells: CheckOption[] };
export type SettingsTable = { headers: string[]; rows: SettingsRow[] };
/** 小さな節。saveRef は節の「保存」(押すと確認の小窓が開く) */
export type SettingsSection = { title: string; notes: string[]; saveRef: string };
/** 個人設定。いま開いているタブの中身だけが入る(テーマ設定のタブは除く) */
export type SettingsPage = {
  tabs: SettingsTab[];
  /** 保存の確認の小窓の OK */
  confirmRef: string;
  mail: {
    address: SettingsSection & { input: TextField; kinds: CheckOption[]; addRef: string; deleteRef: string; table: SettingsTable };
    times: SettingsSection & { options: CheckOption[] };
    stop: SettingsSection & { table: SettingsTable };
  } | null;
  favorite: (SettingsSection & { menu: SelectField; addRef: string; resetRef: string; table: SettingsTable }) | null;
  portal: (SettingsSection & { description: string; options: CheckOption[] }) | null;
};
export type GradeFilter = { fail: boolean; inProgress: boolean; noCredit: boolean; transfer: boolean };
export type Grades = {
  entries: GradeEntry[];
  gpa: { byTerm: GpaRow[]; byYear: GpaRow[]; cumulative: GpaRow[] };
  credits: CreditRow[];
  totals: { inProgress: number | null; online: number | null };
  filter: GradeFilter;
  /** 出力ボタンがある種類 */
  exports: ExportKind[];
};

/** 履修登録の段階。文が読めないとき(文言の変更・エラー画面)は unknown */
export type RegStage = "notice" | "select" | "confirm" | "judge" | "done" | "unknown";
/** 授業カードの状態。見たことのないクラスは registered にせず unknown */
export type RegStatus = "registered" | "locked" | "selected" | "pending" | "removing" | "error" | "unknown";
export type RegCourse = { name: string; teacher: string; room: string; code: string; credits: string; signs: string[]; status: RegStatus; syllabusRef: string; removeRef: string };
/** 時間割の 1 コマ。day は 0=月 */
export type RegSlot = { day: number; period: number; courses: RegCourse[]; addRef: string };
/** 追加の小窓の 1 行。checked は今そのコマにある授業、boxRef は選択の枠 */
export type RegCandidate = { name: string; teacher: string; room: string; code: string; credits: string; checked: boolean; status: RegStatus; boxRef: string };
/** 「追加」を押すコマ。不定期科目の追加は "irregular" */
export type RegAddTarget = { day: number; period: number } | "irregular";
export type RegCandidates ={ title: string; list: RegCandidate[]; confirmRef: string; closeRef: string };
export type RegistrationPage = {
  stage: RegStage;
  term: string;
  termCredits: string;
  totalCredits: string;
  /** 段階の一文(エラー文もここ) */
  message: string;
  /** notice のときだけ。節(「1.履修登録の注意点」「2.履修登録」)ごとに「＜見出し＞」と本文 */
  notice: { section: string; items: { title: string; body: string[] }[] }[];
  slots: RegSlot[];
  irregular: RegCourse[];
  irregularAddRef: string;
  judge: { title: string; result: string } | null;
  noMailRef: string;
  refs: { next: string; finalCheck: string; reset: string; toJudge: string; back: string; submit: string };
};
