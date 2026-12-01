import { useTranslations } from "next-intl";
import { UrlFilters } from "@/components/ui/url-filters";
import { subscriptionStatuses } from "./contract";
import { sorts, type Filters } from "./query";

export function FiltersBar({ filters, plans }: { filters: Filters; plans: { id: string; name: string }[] }) {
  const t = useTranslations();
  const any = t("clinics.filters.any");
  return (
    <UrlFilters
      base="/owner/clinics"
      values={filters}
      defaults={{ sort: "created" }}
      hidden={["account"]}
      label={t("clinics.filters.label")}
      search={t("clinics.search.label")}
      controls={[
        { type: "select", name: "subscription", label: t("clinics.filters.subscription"), any, options: subscriptionStatuses.map((s) => [s, t(`overview.status.${s}`)]) },
        { type: "select", name: "plan", label: t("clinics.filters.plan"), any, options: plans.map((p) => [p.id, p.name]) },
        { type: "date", name: "from", label: t("clinics.filters.from") },
        { type: "date", name: "to", label: t("clinics.filters.to") },
        { type: "select", name: "sort", label: t("clinics.filters.sort"), options: sorts.map((s) => [s, t(`clinics.sort.${s}`)]) },
      ]}
    />
  );
}
