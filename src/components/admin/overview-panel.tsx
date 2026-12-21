import { useQuery } from "@tanstack/react-query";
import { Eye, HardDrive, MessageSquare, MousePointerClick, Package } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { PlatformBadge } from "@/components/platform-badge";
import { buildLast7Days, dailyAnalyticsQuery, todayDateKey } from "@/lib/analytics";
import { CATEGORIES, PLATFORMS } from "@/lib/catalog";
import { categoriesQuery, productListQuery } from "@/lib/products.queries";
import { collection, getCountFromServer } from "firebase/firestore";
import { db } from "@/lib/firebase";
import {
  formatStorageBytes,
  getFirestoreImageStorageUsage,
  MAX_FIRESTORE_STORAGE_BYTES,
  type FirestoreStorageUsage,
} from "@/lib/firestore-images";
import { handleFirestoreError, OperationType } from "@/lib/firestore-errors";

function formatShortDay(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  if (!y || !m || !d) return dateKey;
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

function StatCard({
  label,
  value,
  sublabel,
  icon: Icon,
}: {
  label: string;
  value: string;
  sublabel: string;
  icon: typeof Eye;
}) {
  return (
    <div className="rounded-2xl border bg-card p-3.5 shadow-card sm:rounded-3xl sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-muted-foreground sm:text-sm">{label}</p>
        <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-accent text-accent-foreground sm:size-9 sm:rounded-2xl">
          <Icon className="size-4" aria-hidden="true" />
        </span>
      </div>
      <p className="mt-2 font-display text-2xl font-extrabold tracking-tight sm:mt-3 sm:text-3xl">{value}</p>
      <p className="mt-0.5 text-[11px] text-muted-foreground sm:mt-1 sm:text-xs">{sublabel}</p>
    </div>
  );
}

export function OverviewPanel() {
  const analytics = useQuery(dailyAnalyticsQuery);
  const products = useQuery(productListQuery({}));
  const categories = useQuery(categoriesQuery);
  const messageCount = useQuery({
    queryKey: ["contact-messages", "count"],
    queryFn: async (): Promise<number> => {
      try {
        const snap = await getCountFromServer(collection(db, "contact_messages"));
        return snap.data().count;
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, "contact_messages");
      }
    },
  });
  const storageUsage = useQuery({
    queryKey: ["storage-usage"],
    queryFn: getFirestoreImageStorageUsage,
  });

  const rows = analytics.data ?? [];
  const todayKey = todayDateKey();
  const todayRow = rows.find((r) => r.date === todayKey);
  const visitsToday = todayRow?.visits ?? 0;
  const totalVisits = rows.reduce((sum, r) => sum + r.visits, 0);
  const totalClicks = rows.reduce((sum, r) => sum + r.clicks, 0);
  const clickRate = totalVisits > 0 ? Math.round((totalClicks / totalVisits) * 100) : 0;

  const chartData = buildLast7Days(rows).map((r) => ({
    day: formatShortDay(r.date),
    Visits: r.visits,
    Clicks: r.clicks,
  }));

  const productItems = products.data?.items ?? [];
  const totalProducts = products.data?.total ?? 0;
  const totalCategories = categories.data?.length ?? CATEGORIES.length;
  const totalMessages = messageCount.data ?? 0;

  const platformCounts = PLATFORMS.map((p) => ({
    value: p.value,
    label: p.label,
    count: productItems.filter((item) => item.platform === p.value).length,
  }));

  if (analytics.isPending) {
    return <p className="py-12 text-center text-muted-foreground">Loading website overview…</p>;
  }

  if (analytics.isError) {
    return (
      <p className="py-12 text-center text-muted-foreground">
        We couldn't load the website overview. Refresh to try again.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <StatCard
          label="Visits today"
          value={visitsToday.toLocaleString("en-IN")}
          sublabel="Unique browser sessions today"
          icon={Eye}
        />
        <StatCard
          label="30-day visits"
          value={totalVisits.toLocaleString("en-IN")}
          sublabel={`Across the last ${rows.length || 1} active ${rows.length === 1 ? "day" : "days"}`}
          icon={Eye}
        />
        <StatCard
          label="Buy clicks"
          value={totalClicks.toLocaleString("en-IN")}
          sublabel={`${clickRate}% click-through from visits`}
          icon={MousePointerClick}
        />
        <StatCard
          label="Catalog"
          value={totalProducts.toLocaleString("en-IN")}
          sublabel={`${totalCategories} categories · ${totalMessages} ${totalMessages === 1 ? "message" : "messages"}`}
          icon={Package}
        />
      </div>

      <StorageUsageCard query={storageUsage} />

      <section
        aria-labelledby="overview-chart-heading"
        className="rounded-2xl border bg-card p-4 shadow-card sm:rounded-3xl sm:p-5"
      >
        <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 id="overview-chart-heading" className="text-lg font-bold">
              Visits & Buy clicks (last 7 days)
            </h2>
            <p className="text-xs text-muted-foreground">Tracked live in Firebase Firestore</p>
          </div>
          <div className="flex items-center gap-4 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-primary" aria-hidden="true" />
              Visits
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-muted-foreground/50" aria-hidden="true" />
              Buy clicks
            </span>
          </div>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} className="stroke-border" />
              <XAxis
                dataKey="day"
                tickLine={false}
                axisLine={false}
                fontSize={12}
                className="fill-muted-foreground"
              />
              <YAxis
                allowDecimals={false}
                tickLine={false}
                axisLine={false}
                fontSize={12}
                className="fill-muted-foreground"
              />
              <Tooltip
                cursor={{ fill: "var(--muted)", opacity: 0.4 }}
                contentStyle={{
                  borderRadius: 16,
                  border: "1px solid var(--border)",
                  background: "var(--card)",
                  color: "var(--foreground)",
                }}
              />
              <Bar dataKey="Visits" fill="var(--primary)" radius={[8, 8, 0, 0]} maxBarSize={32} />
              <Bar
                dataKey="Clicks"
                fill="var(--muted-foreground)"
                fillOpacity={0.5}
                radius={[8, 8, 0, 0]}
                maxBarSize={32}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <div className="grid gap-2.5 sm:gap-3 md:grid-cols-2">
        <section
          aria-labelledby="platform-breakdown-heading"
          className="rounded-2xl border bg-card p-4 shadow-card sm:rounded-3xl sm:p-5"
        >
          <h2 id="platform-breakdown-heading" className="text-base font-bold">
            Products by platform
          </h2>
          <ul className="mt-4 space-y-3">
            {platformCounts.map((p) => {
              const pct = totalProducts > 0 ? Math.round((p.count / totalProducts) * 100) : 0;
              return (
                <li key={p.value} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <PlatformBadge platform={p.value} className="px-2.5 py-0.5 text-[10px]" />
                    <span className="font-semibold">
                      {p.count} <span className="text-xs font-normal text-muted-foreground">({pct}%)</span>
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-brand-gradient transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <section
          aria-labelledby="requests-heading"
          className="flex flex-col justify-between rounded-2xl border bg-card p-4 shadow-card sm:rounded-3xl sm:p-5"
        >
          <div>
            <div className="flex items-center gap-2">
              <MessageSquare className="size-4 text-primary" aria-hidden="true" />
              <h2 id="requests-heading" className="text-base font-bold">
                Product listing requests
              </h2>
            </div>
            <p className="mt-2 font-display text-3xl font-extrabold">
              {totalMessages.toLocaleString("en-IN")}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {totalMessages === 0
                ? "Visitor product requests submitted from the Contact form will appear in the Messages tab."
                : "Open the Messages tab to review and add requested products."}
            </p>
          </div>
          <p className="mt-4 text-xs text-muted-foreground">
            Visits count once per browser session per day so refreshes don't inflate numbers.
          </p>
        </section>
      </div>
    </div>
  );
}

function StorageUsageCard({
  query,
}: {
  query: ReturnType<typeof useQuery<FirestoreStorageUsage>>;
}) {
  const data = query.data;
  const limitBytes = data?.limitBytes ?? MAX_FIRESTORE_STORAGE_BYTES;
  const usedBytes = data?.usedBytes ?? 0;
  const fileCount = data?.fileCount ?? 0;
  const pct = limitBytes > 0 ? Math.min(100, Math.round((usedBytes / limitBytes) * 1000) / 10) : 0;
  const isFull = usedBytes >= limitBytes;
  const isNearFull = !isFull && pct >= 80;

  return (
    <section
      aria-labelledby="storage-usage-heading"
      className="rounded-2xl border bg-card p-4 shadow-card sm:rounded-3xl sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-accent text-accent-foreground sm:size-9 sm:rounded-2xl">
            <HardDrive className="size-4" aria-hidden="true" />
          </span>
          <div>
            <h2 id="storage-usage-heading" className="text-base font-bold">
              Image storage (Firebase)
            </h2>
            <p className="text-xs text-muted-foreground">
              {fileCount} {fileCount === 1 ? "image" : "images"} stored · Auto-compressed on upload
            </p>
          </div>
        </div>
        {data ? (
          <p className="font-display text-sm font-bold sm:text-base">
            {formatStorageBytes(usedBytes)}{" "}
            <span className="font-sans text-xs font-normal text-muted-foreground">
              / {formatStorageBytes(limitBytes)} ({pct}%)
            </span>
          </p>
        ) : null}
      </div>

      {query.isPending ? (
        <p className="mt-3 text-xs text-muted-foreground">Checking Firebase storage usage…</p>
      ) : query.isError ? (
        <p className="mt-3 text-xs text-destructive">
          Could not load Firebase storage usage right now. Refresh to try again.
        </p>
      ) : (
        <div className="mt-3 space-y-1.5">
          <div
            className="h-2.5 overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Firebase image storage used"
          >
            <div
              className={`h-full rounded-full transition-all ${
                isFull
                  ? "bg-destructive"
                  : isNearFull
                    ? "bg-amber-500"
                    : "bg-brand-gradient"
              }`}
              style={{ width: `${Math.max(usedBytes > 0 ? 1.5 : 0, pct)}%` }}
            />
          </div>
          {isFull ? (
            <p className="text-xs font-medium text-destructive">
              1 GB storage limit is full. Delete unused images before uploading more.
            </p>
          ) : isNearFull ? (
            <p className="text-xs font-medium text-amber-600 dark:text-amber-400">
              Storage is over 80% full. Consider removing unused images soon.
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">
              {formatStorageBytes(Math.max(0, limitBytes - usedBytes))} remaining of 1 GB limit · Max
              5 MB raw photo before compression.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
