import { describe, expect, it } from 'vitest'
import { actionLabel, commandFamily, defaultCommand, groupCommands, sharedActionParams } from '../src/shared/command-groups'
import { expand, getDefinition, registry, validateParams } from '../src/main/services/commands/registry'
import type { CommandSummary } from '../src/shared/commands'
const catalog: CommandSummary[] = registry.map((entry) => ({ ...entry, favorite: false }))
const find = (id: string) => catalog.find((entry) => entry.id === id)!
describe('command families', () => {
  it('groups every command exactly once without dropping any action', () => {
    const groups = groupCommands(catalog)
    expect(groups.length).toBeLessThan(catalog.length / 2)
    expect(groups.flatMap((group) => group.commands.map((entry) => entry.id)).sort()).toEqual(catalog.map((entry) => entry.id).sort())
    for (const group of groups) expect(group.commands).toContain(defaultCommand(group))
  })
  it('shows one item per AI tool and keeps every available action', () => {
    const groups = groupCommands(catalog.filter((entry) => entry.category === 'AI Developer CLI'))
    expect(groups.map((group) => group.title)).toEqual(['Codex', 'Claude Code', 'Gemini CLI', 'Antigravity CLI'])
    expect(defaultCommand(groups[0]).id).toBe('ai.codex.start')
    expect(groups[0].commands.map(actionLabel)).toEqual(['Help', 'Version', 'Start session', 'Resume latest'])
    expect(groups[3].commands.map(actionLabel)).toEqual(['Help', 'Start session', 'Resume latest'])
  })
  it('groups all Cloudflare actions into one searchable family', () => {
    const groups = groupCommands(catalog.filter((entry) => entry.id.startsWith('cloudflared.')))
    expect(groups).toHaveLength(1)
    expect(groups[0].title).toBe('Cloudflare Tunnel')
    expect(groups[0].commands).toHaveLength(8)
    expect(defaultCommand(groups[0]).id).toBe('cloudflared.quick')
  })
  it('groups nine ngrok actions under a single item', () => {
    const groups = groupCommands(catalog.filter((entry) => entry.id.startsWith('ngrok.')))
    expect(groups).toHaveLength(1)
    expect(groups[0].title).toBe('ngrok')
    expect(groups[0].commands).toHaveLength(9)
    expect(defaultCommand(groups[0]).id).toBe('ngrok.http')
  })
  it('groups comparisons and keeps Dart Version out of the library', () => {
    const groups = groupCommands(catalog.filter((entry) => entry.id.startsWith('compare.')))
    expect(groups).toHaveLength(1)
    expect(groups[0].title).toBe('File Comparison')
    expect(groups[0].commands).toHaveLength(5)
    expect(defaultCommand(groups[0]).id).toBe('compare.unified')
    expect(catalog.some((entry) => entry.id === 'dart.version')).toBe(false)
  })
  it('keeps file operations in one family', () => {
    const groups = groupCommands(catalog.filter((entry) => entry.id.startsWith('files.')))
    expect(groups).toHaveLength(1)
    expect(groups[0].title).toBe('File Operations')
    expect(groups[0].commands).toHaveLength(11)
    expect(defaultCommand(groups[0]).id).toBe('files.create')
  })
  it('groups all Find actions into one searchable family', () => {
    const groups = groupCommands(catalog.filter((entry) => entry.id.startsWith('find.')))
    expect(groups).toHaveLength(1)
    expect(groups[0].title).toBe('Find')
    expect(groups[0].commands).toHaveLength(7)
    expect(defaultCommand(groups[0]).id).toBe('find.name')
    expect(groups[0].commands.map(actionLabel)).toContain('Large files')
  })
  it('groups Zsh actions into one item', () => {
    const groups = groupCommands(catalog.filter((entry) => entry.id.startsWith('zsh.')))
    expect(groups).toHaveLength(1)
    expect(groups[0].title).toBe('Zsh')
    expect(groups[0].commands).toHaveLength(10)
    expect(defaultCommand(groups[0]).id).toBe('zsh.start')
  })
  it('keeps risk/search/favorite filtered groups limited to matching actions', () => {
    const safe = groupCommands(catalog.filter((entry) => entry.risk === 'safe'))
    expect(safe.flatMap((group) => group.commands).every((entry) => entry.risk === 'safe')).toBe(true)
    const single = groupCommands([find('git.remote.remove')])
    expect(single[0].title).toBe('Git Remotes')
    expect(defaultCommand(single[0]).id).toBe('git.remote.remove')
    expect(single[0].commands).toHaveLength(1)
  })
  it('keeps distinct permission and ACL families', () => {
    expect(groupCommands(catalog.filter((entry) => entry.category === 'Permissions')).map((group) => [group.title, group.commands.length])).toEqual([['File Permissions', 3], ['File ACL', 4]])
    expect(commandFamily(find('git.reset.hard')).id).toBe(commandFamily(find('git.log')).id)
  })
  it('preserves shared targets but does not carry sensitive or incompatible values', () => {
    expect(sharedActionParams(find('system.port'), find('system.port.stop'), { port: '4321' })).toEqual({ port: '4321' })
    expect(sharedActionParams(find('permissions.inspect'), find('permissions.chmod'), { target: 'a file.txt' })).toEqual({ target: 'a file.txt' })
    expect(sharedActionParams(find('git.config.set'), find('git.config.set'), { key: 'user.name', scope: 'local', value: 'private' })).toEqual({ key: 'user.name', scope: 'local', value: 'private' })
    expect(sharedActionParams(find('files.create'), find('files.mkdir'), { targetPath: 'new-file.txt' })).toEqual({})
    expect(sharedActionParams(find('files.create'), find('files.mkdir'), { targetPath: 'custom-folder' })).toEqual({ targetPath: 'custom-folder' })
    expect(sharedActionParams(find('gitleaks.staged'), find('gitleaks.git'), { ignore: 'tests' })).toEqual({ ignore: 'tests' })
  })
  it('groups all Gitleaks actions into one security family', () => {
    const groups = groupCommands(catalog.filter((entry) => entry.id.startsWith('gitleaks.')))
    expect(groups).toHaveLength(1)
    expect(groups[0].title).toBe('Security')
    expect(groups[0].commands).toHaveLength(4)
    expect(defaultCommand(groups[0]).id).toBe('gitleaks.staged')
    expect(groups[0].commands.map(actionLabel)).toContain('Scan staged changes')
    expect(groups[0].commands.map(actionLabel)).toContain('Scan git history')
  })
  it('groups 21 Docker actions into 5 distinct categories', () => {
    const dockerCommands = catalog.filter((entry) => entry.category === 'Docker')
    expect(dockerCommands).toHaveLength(21)
    const groups = groupCommands(dockerCommands)
    expect(groups).toHaveLength(5)
    expect(groups.map((g) => g.title).sort()).toEqual(['Docker Compose', 'Docker Containers', 'Docker Debug', 'Docker Images', 'Docker System'])
    const imagesGroup = groups.find((g) => g.title === 'Docker Images')!
    expect(imagesGroup.commands).toHaveLength(4)
    expect(imagesGroup.commands.map(actionLabel)).toEqual(['List images', 'Pull image', 'Build image', 'Remove image'])
    const containersGroup = groups.find((g) => g.title === 'Docker Containers')!
    expect(containersGroup.commands).toHaveLength(7)
    const debugGroup = groups.find((g) => g.title === 'Docker Debug')!
    expect(debugGroup.commands).toHaveLength(3)
    const composeGroup = groups.find((g) => g.title === 'Docker Compose')!
    expect(composeGroup.commands).toHaveLength(4)
    const systemGroup = groups.find((g) => g.title === 'Docker System')!
    expect(systemGroup.commands).toHaveLength(3)
    expect(systemGroup.commands.map(actionLabel)).toContain('Version')
    const pythonGroup = groupCommands(catalog.filter((entry) => entry.id === 'python.version'))
    expect(pythonGroup[0].title).toBe('System Information')
  })
  it('groups 22 Multipass actions into 4 distinct categories and validates parameters', () => {
    const multipassCommands = catalog.filter((entry) => entry.category === 'Multipass')
    expect(multipassCommands).toHaveLength(22)
    const groups = groupCommands(multipassCommands)
    expect(groups).toHaveLength(4)
    expect(groups.map((g) => g.title)).toEqual([
      'Multipass Setup & Info',
      'Multipass Create Instance',
      'Multipass Instances',
      'Multipass Shell',
    ])
    expect(groups[0].commands).toHaveLength(6)
    expect(groups[1].commands).toHaveLength(2)
    expect(groups[2].commands).toHaveLength(12)
    expect(groups[3].commands).toHaveLength(2)
    expect(groups[3].commands.map(actionLabel)).toEqual(['Open VM shell', 'Exit VM shell'])
    expect(groups[2].commands.map(actionLabel)).toEqual(expect.arrayContaining(['Delete instance', 'Purge deleted instances']))
    expect(sharedActionParams(find('multipass.instance.info'), find('multipass.instance.start'), { instance: 'my-vm' })).toEqual({ instance: 'my-vm' })

    const customDef = getDefinition('multipass.create.custom')
    const valid = validateParams(customDef, { image: '24.04', instance: 'coolify', cpus: '2', memory: '4G', disk: '40G' })
    expect(expand(customDef, valid)).toEqual(['launch', '24.04', '--name', 'coolify', '--cpus', '2', '--memory', '4G', '--disk', '40G'])
    expect(() => validateParams(customDef, { image: '24.04', instance: '--bad', cpus: '2', memory: '4G', disk: '40G' })).toThrow()
    expect(() => validateParams(customDef, { image: '24.04', instance: 'coolify', cpus: '0', memory: '4G', disk: '40G' })).toThrow()
    expect(() => validateParams(customDef, { image: '24.04', instance: 'coolify', cpus: '2', memory: 'bad', disk: '40G' })).toThrow()
  })
})
