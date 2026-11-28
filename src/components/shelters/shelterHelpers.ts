import type { Language, TranslationDictionary } from '../../i18n/types';
import type { ShelterRecord, ShelterStatus } from '../../services/sheltersService';

export function resolveShelterStatus(shelter: ShelterRecord): ShelterStatus {
  if (!shelter.statusVerified || !shelter.status) {
    return 'unknown';
  }
  return shelter.status;
}

export function getShelterStatusLabel(status: ShelterStatus, t: TranslationDictionary): string {
  switch (status) {
    case 'available':
      return t.shelters.statusAvailable;
    case 'limited':
      return t.shelters.statusLimited;
    case 'full':
      return t.shelters.statusFull;
    case 'unknown':
      return t.shelters.statusUnknown;
  }
}

export function resolveShelterText(shelter: ShelterRecord, language: Language) {
  if (language === 'or') {
    return {
      name: shelter.odiaName?.trim() || shelter.name,
      address: shelter.odiaAddress?.trim() || shelter.address,
      shelterType: shelter.odiaShelterType?.trim() || shelter.shelterType,
      facilities:
        shelter.odiaFacilities && shelter.odiaFacilities.length > 0
          ? shelter.odiaFacilities
          : shelter.facilities ?? [],
      accessibility:
        shelter.odiaAccessibilityFeatures && shelter.odiaAccessibilityFeatures.length > 0
          ? shelter.odiaAccessibilityFeatures
          : shelter.accessibilityFeatures ?? [],
    };
  }

  return {
    name: shelter.name,
    address: shelter.address,
    shelterType: shelter.shelterType,
    facilities: shelter.facilities ?? [],
    accessibility: shelter.accessibilityFeatures ?? [],
  };
}
