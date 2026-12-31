export type SettingsTab = { label: string; sections: string[]; horizontalControls?: boolean };

export const settingsTabs: Record<string, SettingsTab[]> = {
  Appearance: [
    { label: 'Theme', sections: ['Personalize', 'Theme', 'App font'], horizontalControls: true },
    { label: 'Layout', sections: ['Navigation layout', 'Button size', 'Show scrollbars', 'App language', 'Date format', 'Time format'] },
    { label: 'Motion', sections: ['Screen transitions', 'Loading animation'] },
  ],
  Library: [
    { label: 'Layout', sections: ['Library layout', 'Cover fit'] },
    { label: 'Indicators', sections: ['Book counts', 'Reading progress'] },
    { label: 'Order', sections: ['Library order', 'Android home screen'] },
  ],
  Reader: [
    { label: 'Navigation', sections: ['Chapter navigation', 'Progress display'] },
    { label: 'Reading style', sections: ['Reading display', 'Brightness'], horizontalControls: true },
    { label: 'Notes', sections: ['Contents panel'] },
  ],
};

export function tabForSection(tabs: SettingsTab[], section?: string) {
  return Math.max(0, tabs.findIndex(tab => tab.sections.includes(section ?? '')));
}
