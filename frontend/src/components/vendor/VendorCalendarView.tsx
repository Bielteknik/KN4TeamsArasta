import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar as CalendarIcon,
  CheckCircle2,
  Clock,
  Minus,
  Plus,
} from 'lucide-react';
import { ProductionTask, VendorSettings } from '../../types/mall';

interface VendorCalendarViewProps {
  storeId: string;
  tasks: ProductionTask[];
  settings: VendorSettings;
  onUpdateCapacity: (newCapacity: number) => void;
  onUpdateTask: (taskId: string, patch: Partial<ProductionTask>) => void;
  onAddTask: (task: ProductionTask) => void;
}

const WEEK_DAYS = [
  { date: '2026-12-21', dayName: 'Pzt', label: '21 Aralık' },
  { date: '2026-12-22', dayName: 'Sal', label: '22 Aralık' },
  { date: '2026-12-23', dayName: 'Çar', label: '23 Aralık' },
  { date: '2026-12-24', dayName: 'Per', label: '24 Aralık' },
  { date: '2026-12-25', dayName: 'Cum', label: '25 Aralık' },
  { date: '2026-12-26', dayName: 'Cmt', label: '26 Aralık' },
  { date: '2026-12-27', dayName: 'Paz', label: '27 Aralık' },
];

// December 2026 starts on Tuesday (index 1 in Mon..Sun) and has 31 days
const DEC_2026_DAYS = Array.from({ length: 31 }, (_, i) => {
  const day = i + 1;
  const iso = `2026-12-${String(day).padStart(2, '0')}`;
  return { day, iso };
});

export const VendorCalendarView: React.FC<VendorCalendarViewProps> = ({
  storeId,
  tasks,
  settings,
  onUpdateCapacity,
  onUpdateTask,
  onAddTask,
}) => {
  const [viewMode, setViewMode] = useState<'daily' | 'weekly' | 'monthly'>('weekly');
  const [selectedDate, setSelectedDate] = useState<string>('2026-12-21');
  const [addingOpen, setAddingOpen] = useState(false);

  const [newTitle, setNewTitle] = useState('');
  const [newOrderNo, setNewOrderNo] = useState('ARS-2026-5120');
  const [newCustomer, setNewCustomer] = useState('');
  const [newDate, setNewDate] = useState('2026-12-22');
  const [newDue, setNewDue] = useState('2026-12-26');
  const [newHours, setNewHours] = useState('4');
  const [newUnits, setNewUnits] = useState('1');

  const delayedTasks = useMemo(
    () => tasks.filter((t) => t.isDelayed && t.stage !== 'Tamamlandı'),
    [tasks]
  );

  const tasksByDate = useMemo(() => {
    const map = new Map<string, ProductionTask[]>();
    for (const t of tasks) {
      const arr = map.get(t.scheduledDate) || [];
      arr.push(t);
      map.set(t.scheduledDate, arr);
    }
    return map;
  }, [tasks]);

  const capacity = Math.max(1, settings.dailyProductionCapacity);

  const getCapacityMeta = (dateIso: string) => {
    const dayTasks = tasksByDate.get(dateIso) || [];
    const used = dayTasks.reduce(
      (s, t) => s + (t.stage === 'Tamamlandı' ? 0 : t.capacityUnits),
      0
    );
    const pct = Math.min(100, Math.round((used / capacity) * 100));
    const status =
      used > capacity
        ? 'Aşıldı'
        : used === capacity
          ? 'Dolu'
          : pct >= 70
            ? 'Yoğun'
            : 'Müsait';
    return { dayTasks, used, pct, status };
  };

  const handleAdvanceStage = (task: ProductionTask) => {
    const order: ProductionTask['stage'][] = [
      'Planlandı',
      'Üretimde',
      'Kalite Kontrol',
      'Tamamlandı',
    ];
    const idx = order.indexOf(task.stage);
    const nextStage = order[Math.min(order.length - 1, idx + 1)];
    onUpdateTask(task.id, {
      stage: nextStage,
      isDelayed: nextStage === 'Tamamlandı' ? false : task.isDelayed,
    });
  };

  const handleCreateTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    onAddTask({
      id: `pt-custom-${Date.now()}`,
      storeId,
      orderNumber: newOrderNo.trim() || 'ÖZEL-PLAN',
      productTitle: newTitle.trim(),
      customerName: newCustomer.trim() || 'Atölye Planı',
      scheduledDate: newDate,
      dueDate: newDue,
      craftHours: Math.max(1, Number(newHours) || 3),
      capacityUnits: Math.max(1, Number(newUnits) || 1),
      stage: 'Planlandı',
    });
    setNewTitle('');
    setNewCustomer('');
    setAddingOpen(false);
  };

  const selectedDayMeta = getCapacityMeta(selectedDate);

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-[#D5C6AE]">
        <div>
          <p className="text-[11px] uppercase tracking-[0.16em] text-[#A58B68] font-semibold">
            El Emeği Kapasite ve Termin Planlama
          </p>
          <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#20201F] mt-0.5">
            Üretim Takvimi
          </h1>
          <p className="text-xs text-[#34312C]/80 mt-0.5">
            Günlük atölye kapasitenizi belirleyin, teslim tarihlerini takip edin ve gecikmeleri önleyin.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Daily Capacity Setting */}
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-[6px] bg-[#FFFDF9] border border-[#D5C6AE] text-xs">
            <span className="text-[#34312C]/80 font-medium">Günlük Kapasite:</span>
            <button
              type="button"
              aria-label="Günlük kapasiteyi azalt"
              onClick={() => onUpdateCapacity(Math.max(1, capacity - 1))}
              className="w-8 h-8 rounded hover:bg-[#F5F0E8] flex items-center justify-center"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="tabular-nums font-semibold text-[#20201F] min-w-[44px] text-center">
              {capacity} birim
            </span>
            <button
              type="button"
              aria-label="Günlük kapasiteyi artır"
              onClick={() => onUpdateCapacity(Math.min(15, capacity + 1))}
              className="w-8 h-8 rounded hover:bg-[#F5F0E8] flex items-center justify-center"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* View Switcher */}
          <div className="inline-flex rounded-[6px] border border-[#D5C6AE] bg-[#FFFDF9] p-0.5">
            {[
              { key: 'daily' as const, label: 'Günlük' },
              { key: 'weekly' as const, label: 'Haftalık' },
              { key: 'monthly' as const, label: 'Aylık' },
            ].map((v) => (
              <button
                key={v.key}
                type="button"
                onClick={() => setViewMode(v.key)}
                className={`px-3 py-1.5 rounded-[4px] text-xs font-semibold transition-colors ${
                  viewMode === v.key
                    ? 'bg-[#20201F] text-[#F5F0E8]'
                    : 'text-[#34312C] hover:text-[#20201F]'
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setAddingOpen((p) => !p)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[6px] bg-[#20201F] text-[#F5F0E8] text-xs font-semibold hover:bg-[#34312C]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Üretim Planı Ekle</span>
          </button>
        </div>
      </div>

      {/* Add Task Inline Form */}
      {addingOpen && (
        <form
          onSubmit={handleCreateTask}
          className="p-4 rounded-[8px] bg-[#FFFDF9] border border-[#A58B68] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end"
        >
          <div className="lg:col-span-2">
            <label className="block text-[11px] font-semibold text-[#34312C] mb-1">
              Ürün / İş Başlığı *
            </label>
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Örn: Keten Masa Örtüsü Nakışı"
              className="w-full px-3 py-1.5 rounded-[6px] border border-[#D5C6AE] bg-[#F5F0E8]/40 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#34312C] mb-1">
              Sipariş / Ref No
            </label>
            <input
              type="text"
              value={newOrderNo}
              onChange={(e) => setNewOrderNo(e.target.value)}
              className="w-full px-3 py-1.5 rounded-[6px] border border-[#D5C6AE] bg-[#F5F0E8]/40 text-xs tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#34312C] mb-1">
              Plan Tarihi
            </label>
            <input
              type="date"
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-[6px] border border-[#D5C6AE] bg-[#F5F0E8]/40 text-xs tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#34312C] mb-1">
              Tahmini Süre / Birim
            </label>
            <div className="flex gap-1.5">
              <input
                type="number"
                min={1}
                value={newHours}
                onChange={(e) => setNewHours(e.target.value)}
                title="Saat"
                className="w-1/2 px-2 py-1.5 rounded-[6px] border border-[#D5C6AE] bg-[#F5F0E8]/40 text-xs tabular-nums"
              />
              <input
                type="number"
                min={1}
                max={6}
                value={newUnits}
                onChange={(e) => setNewUnits(e.target.value)}
                title="Kapasite Birimi"
                className="w-1/2 px-2 py-1.5 rounded-[6px] border border-[#D5C6AE] bg-[#F5F0E8]/40 text-xs tabular-nums"
              />
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="flex-1 py-1.5 rounded-[6px] bg-[#20201F] text-[#F5F0E8] text-xs font-semibold"
            >
              Kaydet
            </button>
            <button
              type="button"
              onClick={() => setAddingOpen(false)}
              className="px-2.5 py-1.5 rounded-[6px] border border-[#D5C6AE] text-xs"
            >
              İptal
            </button>
          </div>
        </form>
      )}

      {/* Overdue / Delayed Tasks Alert Queue */}
      {delayedTasks.length > 0 && (
        <section className="rounded-[8px] bg-[#DC2626]/5 border border-[#DC2626]/30 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-[0.1em] text-[#B91C1C] flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4" />
              <span>Geciken İşler ve Öncelikli Terminler ({delayedTasks.length})</span>
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {delayedTasks.map((task) => (
              <div
                key={task.id}
                className="p-3.5 rounded-[6px] bg-[#FFFDF9] border border-[#DC2626]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#20201F] truncate">
                    {task.productTitle}
                  </p>
                  <p className="text-[11px] text-[#34312C]/80">
                    {task.orderNumber} · {task.customerName} · Termin:{' '}
                    <strong className="tabular-nums text-[#B91C1C]">{task.dueDate}</strong>
                  </p>
                  {task.note && (
                    <p className="text-[11px] text-[#34312C]/75 mt-0.5">{task.note}</p>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateTask(task.id, {
                        scheduledDate: '2026-12-21',
                        dueDate: '2026-12-22',
                        isDelayed: false,
                      })
                    }
                    className="px-2.5 py-1.5 rounded-[4px] border border-[#D5C6AE] text-[11px] font-semibold text-[#20201F] hover:bg-[#F5F0E8]"
                  >
                    Bugüne Al
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateTask(task.id, { stage: 'Tamamlandı', isDelayed: false })
                    }
                    className="px-2.5 py-1.5 rounded-[4px] bg-[#15803D] text-white text-[11px] font-semibold"
                  >
                    Tamamlandı
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* VIEW MODE 1: WEEKLY */}
      {viewMode === 'weekly' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-7 gap-3">
          {WEEK_DAYS.map((wd) => {
            const meta = getCapacityMeta(wd.date);
            const isToday = wd.date === '2026-12-21';
            return (
              <div
                key={wd.date}
                className={`rounded-[8px] border p-3.5 flex flex-col justify-between min-h-[260px] ${
                  isToday
                    ? 'bg-[#FFFDF9] border-[#20201F]'
                    : 'bg-[#FFFDF9] border-[#D5C6AE]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between pb-2 border-b border-[#D5C6AE]/70">
                    <div>
                      <span className="text-[10px] uppercase tracking-[0.1em] text-[#A58B68] font-semibold block">
                        {wd.dayName} {isToday ? '· Bugün' : ''}
                      </span>
                      <span className="tabular-nums text-xs font-semibold text-[#20201F]">
                        {wd.label}
                      </span>
                    </div>
                    <span
                      className={`tabular-nums px-1.5 py-0.5 rounded-[4px] text-[10px] font-semibold border ${
                        meta.status === 'Aşıldı'
                          ? 'bg-[#DC2626]/10 text-[#B91C1C] border-[#DC2626]/30'
                          : meta.status === 'Dolu' || meta.status === 'Yoğun'
                            ? 'bg-[#D97706]/12 text-[#B45309] border-[#D97706]/35'
                            : 'bg-[#16A34A]/10 text-[#15803D] border-[#16A34A]/30'
                      }`}
                    >
                      {meta.used}/{capacity}
                    </span>
                  </div>

                  {/* Capacity Bar */}
                  <div className="mt-2 h-1.5 rounded bg-[#D5C6AE]/45 overflow-hidden">
                    <div
                      className={`h-full ${
                        meta.used > capacity
                          ? 'bg-[#DC2626]'
                          : meta.pct >= 70
                            ? 'bg-[#D97706]'
                            : 'bg-[#20201F]'
                      }`}
                      style={{ width: `${meta.pct}%` }}
                    />
                  </div>

                  {/* Day's Tasks */}
                  <div className="mt-3 space-y-2">
                    {meta.dayTasks.length === 0 ? (
                      <p className="text-[11px] text-[#34312C]/55 py-4 text-center">
                        Planlı iş yok
                      </p>
                    ) : (
                      meta.dayTasks.map((task) => (
                        <div
                          key={task.id}
                          className="p-2.5 rounded-[6px] bg-[#F5F0E8]/75 border border-[#D5C6AE]/80 space-y-1.5"
                        >
                          <p className="text-[11px] font-semibold text-[#20201F] leading-snug line-clamp-2">
                            {task.productTitle}
                          </p>
                          <p className="tabular-nums text-[10px] text-[#34312C]/75">
                            {task.orderNumber} · {task.craftHours} sa · {task.capacityUnits} br
                          </p>
                          <div className="flex items-center justify-between pt-1">
                            <span className="text-[10px] font-semibold text-[#A58B68]">
                              {task.stage}
                            </span>
                            {task.stage !== 'Tamamlandı' && (
                              <button
                                type="button"
                                onClick={() => handleAdvanceStage(task)}
                                className="text-[10px] font-semibold text-[#20201F] underline underline-offset-2 hover:text-[#A58B68]"
                              >
                                İlerlet
                              </button>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* VIEW MODE 2: DAILY */}
      {viewMode === 'daily' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] p-4 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#A58B68] mb-2">
              Gün Seçin (Aralık 2026)
            </p>
            {WEEK_DAYS.map((wd) => {
              const meta = getCapacityMeta(wd.date);
              return (
                <button
                  key={wd.date}
                  type="button"
                  onClick={() => setSelectedDate(wd.date)}
                  className={`w-full text-left px-3 py-2.5 rounded-[6px] border flex items-center justify-between text-xs ${
                    selectedDate === wd.date
                      ? 'bg-[#20201F] text-[#F5F0E8] border-[#20201F]'
                      : 'bg-[#F5F0E8]/40 text-[#20201F] border-[#D5C6AE] hover:border-[#A58B68]'
                  }`}
                >
                  <span className="font-semibold">
                    {wd.dayName}, {wd.label}
                  </span>
                  <span className="tabular-nums opacity-85">
                    {meta.used}/{capacity} br · {meta.status}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-8 rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#D5C6AE]/70">
              <div>
                <h2 className="font-editorial text-xl font-semibold text-[#20201F]">
                  Günlük Tezgâh Akışı · {selectedDate}
                </h2>
                <p className="tabular-nums text-xs text-[#34312C]/75 mt-0.5">
                  Kullanılan Kapasite: {selectedDayMeta.used} / {capacity} birim ({selectedDayMeta.status})
                </p>
              </div>
              <CalendarIcon className="w-5 h-5 text-[#A58B68]" />
            </div>

            {selectedDayMeta.dayTasks.length === 0 ? (
              <div className="py-10 text-center text-sm text-[#34312C]/75">
                Bu gün için planlanmış üretim görevi bulunmuyor.
              </div>
            ) : (
              <div className="space-y-3">
                {selectedDayMeta.dayTasks.map((task) => (
                  <div
                    key={task.id}
                    className="p-4 rounded-[6px] bg-[#F5F0E8]/60 border border-[#D5C6AE] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="tabular-nums text-xs font-semibold text-[#A58B68]">
                          {task.orderNumber}
                        </span>
                        <span className="text-xs font-semibold px-2 py-0.5 rounded-[4px] bg-[#FFFDF9] border border-[#D5C6AE]">
                          {task.stage}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-[#20201F] mt-1">
                        {task.productTitle}
                      </p>
                      <p className="text-xs text-[#34312C]/80 mt-0.5 flex flex-wrap items-center gap-3">
                        <span>Müşteri: {task.customerName}</span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Clock className="w-3.5 h-3.5 text-[#A58B68]" />
                          {task.craftHours} saat · {task.capacityUnits} kapasite birimi
                        </span>
                        <span className="tabular-nums">Termin: {task.dueDate}</span>
                      </p>
                      {task.note && (
                        <p className="text-xs text-[#34312C]/75 mt-1">{task.note}</p>
                      )}
                    </div>

                    {task.stage !== 'Tamamlandı' ? (
                      <button
                        type="button"
                        onClick={() => handleAdvanceStage(task)}
                        className="px-3.5 py-2 rounded-[6px] bg-[#20201F] text-[#F5F0E8] text-xs font-semibold whitespace-nowrap shrink-0"
                      >
                        Sonraki Aşamaya Geç
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803D]">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Tamamlandı</span>
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* VIEW MODE 3: MONTHLY */}
      {viewMode === 'monthly' && (
        <div className="rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-editorial text-xl font-semibold text-[#20201F]">
              Aralık 2026 Üretim Takvimi
            </h2>
            <div className="flex items-center gap-3 text-[11px] text-[#34312C]">
              <span>Pzt–Paz · Tıklayarak günlük görünüme geçin</span>
            </div>
          </div>

          <div className="overflow-x-auto -mx-2 px-2">
            <div className="min-w-[640px]">
              <div className="grid grid-cols-7 gap-2 text-center text-[11px] font-semibold uppercase tracking-[0.08em] text-[#34312C]/70 mb-2">
                {['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'].map((d) => (
                  <div key={d} className="py-1">
                    {d}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-2">
                {/* Dec 1, 2026 is Tuesday -> 1 blank slot for Monday */}
                <div className="h-24 rounded-[6px] bg-[#F5F0E8]/30 border border-dashed border-[#D5C6AE]/50" />
                {DEC_2026_DAYS.map((d) => {
                  const meta = getCapacityMeta(d.iso);
                  const isToday = d.iso === '2026-12-21';
                  return (
                    <button
                      key={d.iso}
                      type="button"
                      onClick={() => {
                        setSelectedDate(d.iso);
                        setViewMode('daily');
                      }}
                      className={`h-24 p-2 rounded-[6px] border text-left flex flex-col justify-between transition-colors ${
                        isToday
                          ? 'bg-[#20201F] text-[#F5F0E8] border-[#20201F]'
                          : meta.dayTasks.length > 0
                            ? 'bg-[#F5F0E8]/75 border-[#A58B68]/60 hover:border-[#20201F]'
                            : 'bg-[#FFFDF9] border-[#D5C6AE]/70 hover:border-[#A58B68]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="tabular-nums text-xs font-semibold">{d.day}</span>
                        {meta.used > 0 && (
                          <span
                            className={`tabular-nums text-[10px] font-semibold ${
                              isToday ? 'text-[#D5C6AE]' : 'text-[#A58B68]'
                            }`}
                          >
                            {meta.used}/{capacity}
                          </span>
                        )}
                      </div>
                      <div className="space-y-0.5 overflow-hidden">
                        {meta.dayTasks.slice(0, 2).map((t) => (
                          <p
                            key={t.id}
                            className={`text-[10px] truncate ${
                              isToday ? 'text-[#F5F0E8]/90' : 'text-[#34312C]'
                            }`}
                          >
                            • {t.productTitle}
                          </p>
                        ))}
                        {meta.dayTasks.length > 2 && (
                          <p className="text-[9px] text-[#A58B68] font-semibold">
                            +{meta.dayTasks.length - 2} iş daha
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
