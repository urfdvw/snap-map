const partFiles = import.meta.glob('../data/parts/*.json', { eager: true, import: 'default' })
const kitFiles = import.meta.glob('../data/kits/*.json', { eager: true, import: 'default' })

export const parts = new Map(Object.values(partFiles).map((p) => [p.uuid, p]))
export const kits = Object.values(kitFiles).sort((a, b) => a.name.localeCompare(b.name))
