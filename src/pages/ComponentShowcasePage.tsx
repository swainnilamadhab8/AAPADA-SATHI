import { useState } from 'react';
import { Bell, Building2, Home, PhoneCall, Sprout, TrafficCone } from 'lucide-react';
import { AppShell } from '../components/layout';
import {
  ActionCard,
  AlertBanner,
  Button,
  Card,
  ConfirmationDialog,
  EmergencyActionCard,
  EmptyState,
  ErrorState,
  IconButton,
  LoadingState,
  OptionCardGroup,
  SearchInput,
  SectionHeader,
  SelectField,
  StatusBadge,
  TextInput,
} from '../components/ui';
import { useLanguage } from '../i18n/LanguageContext';

export function ComponentShowcasePage() {
  const { t } = useLanguage();
  const [search, setSearch] = useState('');
  const [village, setVillage] = useState('');
  const [district, setDistrict] = useState('');
  const [damageType, setDamageType] = useState('home');
  const [dialogOpen, setDialogOpen] = useState(false);

  return (
    <AppShell title={t.componentsDemo.title} showBack>
      <p className="text-sm text-slate-600">{t.componentsDemo.subtitle}</p>

      <section className="space-y-3">
        <SectionHeader title={t.componentsDemo.buttonsSection} />
        <Card className="space-y-3">
          <Button variant="primary" fullWidth>
            {t.componentsDemo.primaryBtn}
          </Button>
          <Button variant="secondary" fullWidth>
            {t.componentsDemo.secondaryBtn}
          </Button>
          <Button variant="teal" fullWidth>
            {t.componentsDemo.tealBtn}
          </Button>
          <Button
            variant="danger"
            size="lg"
            fullWidth
            leftIcon={<PhoneCall className="h-5 w-5" aria-hidden="true" />}
          >
            {t.componentsDemo.dangerBtn}
          </Button>
          <Button variant="outline" fullWidth>
            {t.componentsDemo.outlineBtn}
          </Button>
          <Button variant="primary" fullWidth loading>
            {t.componentsDemo.loadingBtn}
          </Button>
          <div className="flex items-center gap-3 pt-1">
            <IconButton label={t.nav.alerts} icon={<Bell className="h-5 w-5" />} />
            <IconButton
              label={t.componentsDemo.dangerBtn}
              variant="danger"
              icon={<PhoneCall className="h-5 w-5" />}
            />
          </div>
        </Card>
      </section>

      <section className="space-y-3">
        <SectionHeader title={t.componentsDemo.cardsSection} />
        <div className="grid grid-cols-2 gap-3">
          <EmergencyActionCard
            title={t.componentsDemo.tealBtn}
            subtitle="2.1 km"
            tone="teal"
            icon={<Building2 className="h-5 w-5" aria-hidden="true" />}
          />
          <EmergencyActionCard
            title={t.componentsDemo.dangerBtn}
            subtitle="24×7"
            tone="critical"
            icon={<PhoneCall className="h-5 w-5" aria-hidden="true" />}
          />
        </div>
        <ActionCard
          title={t.componentsDemo.sampleCardTitle}
          description={t.componentsDemo.sampleCardDesc}
          icon={<Building2 className="h-6 w-6" aria-hidden="true" />}
          accent="teal"
          badge="2.1 km"
        />
      </section>

      <section className="space-y-3">
        <SectionHeader title={t.componentsDemo.badgesSection} />
        <Card className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <StatusBadge label={t.componentsDemo.badgeVerified} tone="success" />
            <StatusBadge label={t.componentsDemo.badgePending} tone="warning" />
            <StatusBadge label={t.componentsDemo.badgeCritical} tone="critical" />
          </div>
          <AlertBanner
            severity="info"
            title={t.componentsDemo.alertBannerTitle}
            message={t.componentsDemo.alertBannerMsg}
          />
          <Button variant="outline" fullWidth onClick={() => setDialogOpen(true)}>
            {t.componentsDemo.openDialogBtn}
          </Button>
        </Card>
      </section>

      <section className="space-y-3">
        <SectionHeader title={t.componentsDemo.formsSection} />
        <Card className="space-y-4">
          <SearchInput
            label={t.componentsDemo.searchLabel}
            placeholder={t.componentsDemo.searchPlaceholder}
            clearLabel={t.componentsDemo.searchClear}
            value={search}
            onChange={setSearch}
          />
          <TextInput
            label={t.componentsDemo.sampleInputLabel}
            placeholder={t.componentsDemo.sampleInputPlaceholder}
            helperText={t.componentsDemo.sampleInputHelper}
            value={village}
            onChange={(e) => setVillage(e.target.value)}
          />
          <SelectField
            label={t.componentsDemo.sampleSelectLabel}
            placeholder={t.profile.districtSelect}
            value={district}
            onChange={(e) => setDistrict(e.target.value)}
            options={[
              { value: 'puri', label: 'Puri' },
              { value: 'khordha', label: 'Khordha' },
              { value: 'balasore', label: 'Balasore' },
              { value: 'cuttack', label: 'Cuttack' },
            ]}
          />
          <OptionCardGroup
            label={t.componentsDemo.sampleOptionGroupLabel}
            value={damageType}
            onChange={setDamageType}
            options={[
              {
                value: 'home',
                label: t.componentsDemo.optionHome,
                icon: <Home className="h-5 w-5" aria-hidden="true" />,
              },
              {
                value: 'crop',
                label: t.componentsDemo.optionCrop,
                icon: <Sprout className="h-5 w-5" aria-hidden="true" />,
              },
              {
                value: 'road',
                label: t.componentsDemo.optionRoad,
                icon: <TrafficCone className="h-5 w-5" aria-hidden="true" />,
              },
            ]}
          />
        </Card>
      </section>

      <section className="space-y-3">
        <SectionHeader title={t.componentsDemo.statesSection} />
        <LoadingState />
        <EmptyState onAction={() => {}} />
        <ErrorState onRetry={() => {}} />
      </section>

      <ConfirmationDialog
        open={dialogOpen}
        title={t.componentsDemo.dialogTitle}
        description={t.componentsDemo.dialogDesc}
        confirmLabel={t.common.confirm}
        cancelLabel={t.common.cancel}
        onConfirm={() => setDialogOpen(false)}
        onCancel={() => setDialogOpen(false)}
      />
    </AppShell>
  );
}
