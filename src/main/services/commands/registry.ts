import { gitleaksIgnoreLabels, gitleaksIgnoreOptions, sshAgentLifetimes, sshAgentLifetimeLabels, sshKeyTypes } from '../../../shared/extended'
import { configKeys } from '../../../shared/git'
import { hasControlCharacters } from '../../../shared/text'
import { redact } from '../execution/redact'
import { z } from 'zod'
import type { CommandParameter, CommandSummary } from '../../../shared/commands'
import { PublicError } from '../workspace/service'

export type Argument = string | { param: string } | { flag: string; param: string }
export interface Definition extends Omit<CommandSummary, 'favorite'> { executable: string; arguments: Argument[]; mutation: boolean; network?: boolean; projectFile?: string; successExitCodes?: number[] }
const name = (key = 'name', label = 'Remote Name', defaultValue = 'origin'): CommandParameter => ({ key, label, type: 'string', required: true, defaultValue })
const choice = (key: string, label: string, options: string[], defaultValue = options[0]): CommandParameter => ({ key, label, type: 'enum', required: true, options, defaultValue })
const stashParameters = (): CommandParameter[] => [name('stash', 'Stash Reference', 'stash@{0}'), { key: 'expectedOid', label: 'Expected Stash Commit (optional)', type: 'string', required: false, defaultValue: '' }]
const param = (key: string): Argument => ({ param: key })
const definitions: Definition[] = []
function git(id: string, title: string, description: string, args: Argument[], parameters: CommandParameter[] = [], risk: Definition['risk'] = 'safe', aliases: string[] = [], network = false) {
  definitions.push({ id: `git.${id}`, title, description, category: 'Git', aliases, risk, parameters, arguments: args, executable: 'git', requiresRepository: true, supportedPlatforms: ['darwin', 'win32', 'linux'], mutation: risk !== 'safe', network, examples: [`git ${args.map((arg) => typeof arg === 'string' ? arg : `<${arg.param}>`).join(' ')}`] })
}
git('remote.set-url', 'Change Git Remote URL', 'Update the remote repository address', ['remote', 'set-url', '--', param('name'), param('url')], [name(), name('url', 'New Remote URL', 'git@github.com:user/repo.git')], 'caution', ['change remote', 'change git remote', 'change remote url'])
git('remote.add', 'Add Git Remote', 'Add a new remote repository', ['remote', 'add', '--', param('name'), param('url')], [name(), name('url', 'Remote URL', 'git@github.com:user/repo.git')], 'caution')
git('remote.remove', 'Remove Git Remote', 'Remove configuration and remote-tracking references', ['remote', 'remove', '--', param('name')], [name()], 'dangerous')
git('remote.list', 'List Git Remotes', 'Show configured fetch and push addresses', ['remote', '-v'])
git('remote.rename', 'Rename Git Remote', 'Rename an existing remote', ['remote', 'rename', '--', param('name'), param('newName')], [name(), name('newName', 'New Remote Name', 'upstream')], 'caution')
git('status', 'Git Status', 'Inspect staged, unstaged and untracked changes', ['status', '--short', '--branch'], [], 'safe', ['working tree', 'changes'])
git('config.list', 'List Git Config', 'List configuration for the selected scope', ['config', { flag: '--', param: 'scope' }, '--list', '--show-origin'], [choice('scope', 'Scope', ['local', 'global'])])
git('config.get', 'Get Git Config', 'Read a supported configuration key', ['config', { flag: '--', param: 'scope' }, '--get', param('key')], [choice('scope', 'Scope', ['local', 'global']), choice('key', 'Config Key', [...configKeys])])
git('config.set', 'Set Git Config', 'Update a supported local or global setting', ['config', { flag: '--', param: 'scope' }, param('key'), param('value')], [choice('scope', 'Scope', ['local', 'global']), choice('key', 'Config Key', [...configKeys]), name('value', 'Config Value', '')], 'caution')
git('branch.list', 'List Git Branches', 'List local branches', ['branch', '--list'])
git('branch.create', 'Create Git Branch', 'Create a branch at the current commit', ['branch', '--', param('branch')], [name('branch', 'Branch Name', 'feature/new-work')], 'caution', ['create branch', 'new branch', 'tạo nhánh'])
git('branch.switch', 'Switch Git Branch', 'Switch to an existing local branch', ['switch', '--', param('branch')], [name('branch', 'Branch Name', 'main')], 'caution', ['switch branch', 'checkout branch', 'git checkout', 'chuyển nhánh'])
git('branch.delete', 'Delete Git Branch', 'Delete a merged local branch; unmerged deletion is refused', ['branch', '-d', '--', param('branch')], [name('branch', 'Branch Name', 'feature/finished')], 'dangerous')
git('branch.rename', 'Rename Git Branch', 'Rename a local branch without overwriting another branch', ['branch', '-m', '--', param('branch'), param('newBranch')], [name('branch', 'Current Branch Name', 'feature/old-name'), name('newBranch', 'New Branch Name', 'feature/new-name')], 'caution')
git('checkout.branch', 'Checkout Git Branch', 'Switch to an existing local branch using git checkout', ['checkout', param('branch')], [name('branch', 'Branch Name', 'main')], 'caution', ['git checkout', 'checkout branch', 'switch branch', 'chuyển branch', 'chuyển nhánh'])
git('checkout.b', 'Checkout New Git Branch', 'Create and switch to a new local branch in one step (git checkout -b)', ['checkout', '-b', param('branch')], [name('branch', 'New Branch Name', 'feature/new-branch')], 'caution', ['git checkout -b', 'checkout new branch', 'create and checkout branch', 'tạo branch mới', 'tạo và chuyển nhánh'])
git('checkout.commit', 'Checkout Git Commit', 'Check out a commit in detached HEAD state to inspect history or test changes', ['checkout', param('ref')], [name('ref', 'Target Commit or Tag', 'HEAD~1')], 'caution', ['checkout commit', 'detached HEAD', 'git checkout commit', 'xem commit'])
git('checkout.file', 'Checkout Git File', 'Discard unstaged changes in one file and restore its content from index', ['checkout', '--', param('path')], [name('path', 'Repository-relative File', '')], 'caution', ['checkout file', 'discard file changes', 'git checkout --', 'hủy thay đổi file'])
git('stage', 'Stage File', 'Stage the selected file, including its current changes or deletion', ['add', '--', param('path')], [name('path', 'Repository-relative File', '')], 'caution')
git('unstage', 'Unstage File', 'Remove the selected file from the index without discarding worktree content', ['restore', '--staged', '--', param('path')], [name('path', 'Repository-relative File', '')], 'caution')
git('fetch', 'Git Fetch', 'Fetch refs from a configured remote', ['fetch', '--', param('name')], [name()], 'caution', [], true)
git('pull', 'Git Pull', 'Fast-forward only; conflicts or divergence are refused', ['pull', '--ff-only', '--', param('name'), param('branch')], [name(), name('branch', 'Remote Branch', 'main')], 'caution', [], true)
git('push', 'Git Push', 'Push a local branch without force', ['push', '--', param('name'), param('branch')], [name(), name('branch', 'Local Branch', 'main')], 'caution', [], true)
git('log', 'Git Log', 'Show the latest 30 commits', ['log', '--no-show-signature', '--oneline', '-30'])
git('diff', 'Git Diff', 'Show unstaged changes without external diff drivers', ['diff', '--no-ext-diff', '--no-textconv'])
git('stash.list', 'List Git Stashes', 'List saved stash entries', ['stash', 'list'])
git('stash.push', 'Save Git Stash', 'Stash tracked changes; untracked files remain', ['stash', 'push', '-m', 'DevCommand stash'], [], 'caution')
git('stash.apply', 'Apply Git Stash', 'Apply a saved stash without dropping it', ['stash', 'apply', param('stash')], stashParameters(), 'caution')
git('stash.pop', 'Pop Git Stash', 'Apply a stash and remove it only after successful application', ['stash', 'pop', param('stash')], stashParameters(), 'dangerous')
git('stash.drop', 'Drop Git Stash', 'Permanently remove a stash entry without applying it', ['stash', 'drop', param('stash')], stashParameters(), 'dangerous')
git('restore', 'Restore Tracked Files', 'Discard unstaged tracked changes across this worktree', ['restore', '--worktree', '--', '.'], [], 'dangerous', ['discard changes'])
for (const mode of ['soft', 'mixed', 'hard']) git(`reset.${mode}`, `Git Reset ${mode[0].toUpperCase() + mode.slice(1)}`, `Reset ${mode === 'hard' ? 'HEAD, index and tracked files' : mode === 'mixed' ? 'HEAD and index' : 'HEAD only'}`, ['reset', `--${mode}`, param('ref'), '--'], [name('ref', 'Target Commit', 'HEAD~1')], mode === 'soft' ? 'caution' : 'dangerous', ['undo commit', `reset ${mode}`])
for (const executable of ['git', 'node', 'docker']) definitions.push({ id: `${executable}.version`, title: `${executable[0].toUpperCase() + executable.slice(1)} Version`, description: `Check the installed ${executable} CLI`, category: executable === 'git' ? 'Git' : executable === 'node' ? 'Node' : 'Docker', aliases: [`${executable} version`], risk: 'safe', parameters: [], arguments: ['--version'], executable, requiresRepository: false, supportedPlatforms: ['darwin', 'win32', 'linux'], mutation: false, examples: [`${executable} --version`] })
for (const [id, title, executable, args] of [['system.pwd', 'Print Working Directory', 'pwd', []], ['system.list', 'List Directory', 'ls', ['-la']]] as const) definitions.push({ id, title, description: 'Inspect the selected workspace or home directory', category: 'System', aliases: [id === 'system.pwd' ? 'pwd' : 'ls'], risk: 'safe', parameters: [], arguments: [...args], executable, requiresRepository: false, supportedPlatforms: ['darwin', 'linux'], mutation: false, examples: [executable + ' ' + args.join(' ')] })
function pack(id: string, title: string, description: string, category: Definition['category'], executable: string, args: Argument[], options: Partial<Pick<Definition, 'parameters' | 'risk' | 'mutation' | 'network' | 'supportedPlatforms' | 'projectFile' | 'aliases' | 'requiresRepository' | 'interactive' | 'successExitCodes'>> = {}) {
  definitions.push({ id, title, description, category, executable, arguments: args, parameters: [], risk: 'safe', mutation: false, aliases: [id.replaceAll('.', ' ')], supportedPlatforms: ['darwin', 'win32', 'linux'], requiresRepository: !!options.projectFile, examples: [displayCommand(executable, args.map((arg) => typeof arg === 'string' ? arg : `<${arg.param}>`))], ...options })
}
pack('npm.version', 'npm Version', 'Show the installed npm CLI version', 'Node', 'npm', ['--version'], { supportedPlatforms: ['darwin', 'linux'] })
pack('npm.dependencies', 'List Node Dependencies', 'Inspect direct dependencies without running package scripts', 'Node', 'npm', ['ls', '--depth=0', '--ignore-scripts', '--offline', '--no-audit', '--no-fund'], { projectFile: 'package.json', supportedPlatforms: ['darwin', 'linux'] })
pack('node.runtime', 'Node Runtime Details', 'Show runtime versions and platform using fixed built-in code', 'Node', 'node', ['-p', 'JSON.stringify({versions:process.versions,platform:process.platform,arch:process.arch},null,2)'])
pack('flutter.version', 'Flutter Version', 'Show Flutter SDK version; may initialize SDK caches', 'Flutter', 'flutter', ['--suppress-analytics', '--version'], { risk: 'caution', mutation: true, network: true, supportedPlatforms: ['darwin', 'linux'] })
pack('flutter.doctor', 'Flutter Doctor', 'Check the local Flutter development toolchain', 'Flutter', 'flutter', ['--suppress-analytics', 'doctor'], { risk: 'caution', mutation: true, network: true, supportedPlatforms: ['darwin', 'linux'] })
pack('flutter.devices', 'Flutter Devices', 'Discover devices connected to this machine', 'Flutter', 'flutter', ['--suppress-analytics', 'devices'], { risk: 'caution', mutation: true, network: true, supportedPlatforms: ['darwin', 'linux'] })
pack('python.version', 'Python Version', 'Show the installed Python 3 version', 'System', 'python3', ['--version'])
for (const [id, title, executable, args] of [
  ['system.whoami', 'Current User', 'whoami', []],
  ['system.hostname', 'Computer Hostname', 'hostname', []],
  ['system.uname', 'Operating System Information', 'uname', ['-a']],
  ['system.uptime', 'System Uptime', 'uptime', []],
  ['system.date', 'Current Date and Time', 'date', []]
] as const) pack(id, title, 'Read local system information without changing configuration', 'System', executable, [...args], { supportedPlatforms: ['darwin', 'linux'] })
pack('system.disk', 'Disk Usage', 'Show filesystem capacity for the current directory', 'System', 'df', ['-h', '.'], { supportedPlatforms: ['darwin', 'linux'] })
pack('system.port', 'Inspect Listening Port', 'List TCP listeners for a numeric port; no processes are killed', 'System', 'lsof', ['-nP', { flag: '-iTCP:', param: 'port' }, '-sTCP:LISTEN'], { parameters: [name('port', 'TCP Port', '3000')], supportedPlatforms: ['darwin', 'linux'] })
pack('system.ports', 'List TCP Listening Ports', 'Show all TCP listening ports with process names and PIDs', 'System', 'lsof', ['-nP', '-iTCP', '-sTCP:LISTEN'], { supportedPlatforms: ['darwin', 'linux'], aliases: ['all listening ports', 'tcp ports', 'xem tat ca TCP listening ports', 'xem tất cả cổng TCP'] })
pack('system.port.process', 'Find Process Using Port', 'Show processes using a TCP or UDP port, including their PIDs', 'System', 'lsof', ['-nP', { flag: '-i:', param: 'port' }], { parameters: [name('port', 'Port', '3000')], supportedPlatforms: ['darwin', 'linux'], aliases: ['process using port', 'pid port', 'xem process dang su dung port', 'xem process đang sử dụng port'] })
pack('system.port.stop', 'Stop Process on Port', 'Stop a TCP listener with SIGTERM after reviewing its PID; defaults to port 3000', 'System', 'kill', ['-TERM', { param: 'pid' }], { parameters: [name('port', 'TCP Port', '3000'), { key: 'pid', label: 'PID (optional, required for multiple listeners)', type: 'string', required: false, defaultValue: '' }], risk: 'dangerous', mutation: true, supportedPlatforms: ['darwin', 'linux'], aliases: ['kill port', 'free port', 'stop process port 3000', 'dung process dang chiem port', 'dừng process đang chiếm port'] })
const comparisonParameters = () => [name('leftFile', 'First file', 'before.txt'), name('rightFile', 'Second file', 'after.txt')]
const comparisonOptions = { supportedPlatforms: ['darwin', 'linux'] as Definition['supportedPlatforms'], successExitCodes: [0, 1] }
pack('compare.unified', 'Compare Files', 'Show a unified diff between two regular files', 'System', 'diff', ['-u', param('leftFile'), param('rightFile')], { ...comparisonOptions, parameters: comparisonParameters(), aliases: ['diff', 'file comparison', 'compare files'] })
pack('compare.brief', 'Check Whether Files Differ', 'Report whether two files differ without printing their contents', 'System', 'diff', ['-q', param('leftFile'), param('rightFile')], { ...comparisonOptions, parameters: comparisonParameters() })
pack('compare.whitespace', 'Compare Files (Ignore Whitespace)', 'Show a unified diff ignoring whitespace differences', 'System', 'diff', ['-u', '-w', param('leftFile'), param('rightFile')], { ...comparisonOptions, parameters: comparisonParameters() })
pack('compare.case', 'Compare Files (Ignore Case)', 'Show a unified diff ignoring letter case', 'System', 'diff', ['-u', '-i', param('leftFile'), param('rightFile')], { ...comparisonOptions, parameters: comparisonParameters() })
pack('compare.bytes', 'Compare Files Byte by Byte', 'Report the first differing byte or an EOF difference', 'System', 'cmp', [param('leftFile'), param('rightFile')], { ...comparisonOptions, parameters: comparisonParameters(), aliases: ['cmp', 'binary comparison', 'compare bytes'] })
const fileOptions = { supportedPlatforms: ['darwin', 'linux'] as Definition['supportedPlatforms'], requiresRepository: true, mutation: true, risk: 'caution' as const }
const fileTarget = () => [name('targetPath', 'Path inside repository', 'new-file.txt')]
const filePair = () => [name('sourcePath', 'Source file', 'source.txt'), name('destinationPath', 'Destination file (full path)', 'destination.txt')]
const dirTarget = () => [name('targetPath', 'Directory path inside repository', 'new-directory')]
const dirPair = () => [name('sourcePath', 'Source directory', 'source-directory'), name('destinationPath', 'Destination directory (full path)', 'destination-directory')]
pack('files.create', 'Create File', 'Create a new empty file without replacing existing paths', 'System', 'touch', [param('targetPath')], { ...fileOptions, parameters: fileTarget(), aliases: ['touch', 'create file', 'file operations', 'tạo file'] })
pack('files.mkdir', 'Create Directory', 'Create one directory under an existing parent', 'System', 'mkdir', [param('targetPath')], { ...fileOptions, parameters: dirTarget(), aliases: ['mkdir', 'create directory', 'tạo thư mục'] })
pack('files.mkdir.parents', 'Create Directory (Nested)', 'Create a directory and any missing parent directories', 'System', 'mkdir', ['-p', param('targetPath')], { ...fileOptions, parameters: dirTarget(), aliases: ['mkdir -p', 'create directory nested', 'tạo thư mục lồng', 'tạo thư mục cha'] })
pack('files.copy', 'Copy File', 'Copy one regular file to a new destination', 'System', 'cp', ['-n', param('sourcePath'), param('destinationPath')], { ...fileOptions, parameters: filePair(), aliases: ['cp', 'copy file', 'sao chép file'] })
pack('files.dir.copy', 'Copy Directory', 'Copy a directory and its contents recursively to a new destination', 'System', 'cp', ['-R', '-n', param('sourcePath'), param('destinationPath')], { ...fileOptions, parameters: dirPair(), aliases: ['cp -R', 'copy directory', 'sao chép thư mục'] })
pack('files.move', 'Move File', 'Move one regular file to a new destination', 'System', 'mv', ['-n', param('sourcePath'), param('destinationPath')], { ...fileOptions, parameters: filePair(), aliases: ['mv', 'move file', 'di chuyển file'] })
pack('files.dir.move', 'Move Directory', 'Move one directory to a new destination', 'System', 'mv', ['-n', param('sourcePath'), param('destinationPath')], { ...fileOptions, parameters: dirPair(), aliases: ['mv dir', 'move directory', 'di chuyển thư mục'] })
pack('files.rename', 'Rename File', 'Rename one regular file using its full destination path', 'System', 'mv', ['-n', param('sourcePath'), param('destinationPath')], { ...fileOptions, parameters: filePair(), aliases: ['rename file', 'đổi tên file'] })
pack('files.dir.rename', 'Rename Directory', 'Rename one directory using its full destination path', 'System', 'mv', ['-n', param('sourcePath'), param('destinationPath')], { ...fileOptions, parameters: dirPair(), aliases: ['rename directory', 'đổi tên thư mục'] })
pack('files.delete', 'Delete File', 'Permanently delete one regular file after confirmation', 'System', 'rm', [param('targetPath')], { ...fileOptions, parameters: fileTarget(), risk: 'dangerous', aliases: ['rm', 'delete file', 'xóa file'] })
pack('files.rmdir', 'Remove Empty Directory', 'Remove a directory only if it is empty', 'System', 'rmdir', [param('targetPath')], { ...fileOptions, parameters: [name('targetPath', 'Directory path inside repository', 'empty-directory')], risk: 'dangerous', aliases: ['rmdir', 'remove empty directory', 'xóa thư mục rỗng'] })
const findParameters = () => [name('searchRoot', 'Search directory', '/'), { ...choice('maxDepth', 'Maximum depth', ['all', '1', '2', '3', '5', '10', '20'], 'all'), optionLabels: { all: 'No limit' } }]
const findOptions = { supportedPlatforms: ['darwin', 'linux'] as Definition['supportedPlatforms'] }
const findBase: Argument[] = ['-P', param('searchRoot'), '-mindepth', '1']
pack('find.name', 'Find by Name', 'Find files by a wildcard pattern, such as *.ts or README*', 'System', 'find', [...findBase, '-type', 'f', '-name', param('pattern'), '-print'], { ...findOptions, parameters: [...findParameters(), name('pattern', 'Filename pattern', '*.ts')] })
pack('find.iname', 'Find by Name (Ignore Case)', 'Find files by name without case sensitivity', 'System', 'find', [...findBase, '-type', 'f', '-iname', param('pattern'), '-print'], { ...findOptions, parameters: [...findParameters(), name('pattern', 'Filename pattern', '*readme*')] })
pack('find.extension', 'Find by Extension', 'Find files with a selected extension', 'System', 'find', [...findBase, '-type', 'f', '-name', { flag: '*.', param: 'extension' }, '-print'], { ...findOptions, parameters: [...findParameters(), name('extension', 'Extension (without dot)', 'ts')] })
pack('find.directory', 'Find Directories', 'Find directories by a wildcard name pattern', 'System', 'find', [...findBase, '-type', 'd', '-name', param('pattern'), '-print'], { ...findOptions, parameters: [...findParameters(), name('pattern', 'Directory name pattern', '*')] })
pack('find.empty', 'Find Empty Files or Directories', 'Find empty regular files or directories', 'System', 'find', [...findBase, '-type', param('entryType'), '-empty', '-print'], { ...findOptions, parameters: [...findParameters(), { ...choice('entryType', 'Find', ['f', 'd']), optionLabels: { f: 'Files', d: 'Directories' } }] })
pack('find.size', 'Find Large Files', 'Find regular files larger than a specified size', 'System', 'find', [...findBase, '-type', 'f', '-size', { flag: '+', param: 'size' }, '-print'], { ...findOptions, parameters: [...findParameters(), name('size', 'Minimum size (e.g. 100M, 1G, 512k)', '100M')] })
pack('find.modified', 'Find Recently Modified Files', 'Find regular files modified within the selected number of days', 'System', 'find', [...findBase, '-type', 'f', '-mtime', { flag: '-', param: 'days' }, '-print'], { ...findOptions, parameters: [...findParameters(), choice('days', 'Modified within (days)', ['1', '3', '7', '14', '30'], '7')] })
const sshPlatforms: Definition['supportedPlatforms'] = ['darwin', 'linux']
const sshConnection = [name('host', 'Hostname or Alias', 'github.com'), name('user', 'SSH User', 'git'), name('port', 'SSH Port', '22')]
pack('ssh.connect', 'Connect with SSH', 'Open an interactive SSH connection using your OpenSSH configuration', 'SSH', 'ssh', ['-p', param('port'), '-l', param('user'), param('host')], { parameters: sshConnection, supportedPlatforms: sshPlatforms, interactive: true, mutation: true, risk: 'caution', network: true, aliases: ['ssh login', 'connect server', 'kết nối SSH'] })
pack('ssh.test', 'Test SSH Authentication', 'Test a direct hostname with strict host-key checking and no interactive prompts', 'SSH', 'ssh', ['-F', '/dev/null', '-T', '-o', 'BatchMode=yes', '-o', 'StrictHostKeyChecking=yes', '-o', 'ConnectTimeout=10', '-o', 'ConnectionAttempts=1', '-o', 'ProxyCommand=none', '-o', 'ProxyJump=none', '-o', 'PermitLocalCommand=no', '-o', 'RemoteCommand=none', '-p', param('port'), '-l', param('user'), param('host')], { parameters: sshConnection.map((field) => field.key === 'host' ? { ...field, label: 'Hostname or IP' } : field), supportedPlatforms: sshPlatforms, mutation: true, risk: 'caution', network: true, aliases: ['ssh -T', 'test ssh', 'kiểm tra SSH'] })
pack('ssh.github.test', 'Test GitHub SSH Connection', 'Check GitHub authentication using your existing SSH configuration; does not start an agent or load keys', 'SSH', 'ssh', ['-T', 'git@github.com'], { supportedPlatforms: sshPlatforms, interactive: true, mutation: true, risk: 'caution', network: true, aliases: ['ssh -T git@github.com', 'test github connection', 'kiểm tra kết nối GitHub'] })
pack('ssh.key.list', 'List SSH Key Files', 'List files in your SSH directory without reading key contents or changing the agent', 'SSH', 'ls', [], { supportedPlatforms: sshPlatforms, aliases: ['ls -la ~/.ssh', 'existing ssh keys', 'liệt kê SSH key'] })
pack('ssh.agent.start', 'Add SSH Key to New Agent', 'Start a new SSH agent and add the selected key in the same terminal tab', 'SSH', 'zsh', ['-f', '-i'], { supportedPlatforms: sshPlatforms, interactive: true, mutation: true, risk: 'caution', parameters: [name('keyName', 'Private key name (inside ~/.ssh)', 'id_ed25519')], aliases: ['add key to new agent', 'ssh-agent', 'eval "$(ssh-agent -s)"', 'khởi động SSH Agent'] })
pack('ssh.version', 'OpenSSH Version', 'Show the installed OpenSSH version', 'SSH', 'ssh', ['-V'], { supportedPlatforms: sshPlatforms })
pack('ssh.help', 'OpenSSH Help', 'Show OpenSSH command-line usage', 'SSH', 'ssh', ['-h'], { supportedPlatforms: sshPlatforms, successExitCodes: [0, 255] })
pack('ssh.key.generate', 'Generate SSH Key', 'Create an ed25519 or RSA 4096-bit key pair; enter the passphrase in the terminal', 'SSH', 'ssh-keygen', [], { parameters: [{ ...choice('keyType', 'Key type', [...sshKeyTypes], 'ed25519'), required: false }, name('keyName', 'Key Basename', 'id_ed25519_devcommand'), { key: 'comment', label: 'Public Comment', type: 'string', required: false, defaultValue: '' }], supportedPlatforms: sshPlatforms, mutation: true, risk: 'caution', interactive: true, aliases: ['ssh-keygen', 'generate key', 'tạo SSH key'] })
pack('ssh.key.comment', 'Change SSH Key Comment', 'Update the comment or email on an existing SSH key pair without regenerating it', 'SSH', 'ssh-keygen', [], { parameters: [name('keyName', 'Key Basename', 'id_ed25519'), { key: 'comment', label: 'New Public Comment / Email', type: 'string', required: false, defaultValue: '' }], supportedPlatforms: sshPlatforms, mutation: true, risk: 'caution', interactive: true, aliases: ['ssh-keygen -c', 'change ssh key comment', 'change ssh email', 'đổi email ssh key', 'đổi comment ssh'] })
pack('ssh.key.fingerprint', 'Show SSH Fingerprint', 'Show the SHA256 fingerprint of a public key in your SSH directory', 'SSH', 'ssh-keygen', [], { parameters: [name('keyName', 'Key Basename', 'id_ed25519')], supportedPlatforms: sshPlatforms, aliases: ['ssh-keygen -lf', 'fingerprint'] })
pack('ssh.agent.list', 'List SSH Agent Identities', 'List fingerprints in the current OS SSH agent', 'SSH', 'ssh-add', ['-l', '-E', 'sha256'], { supportedPlatforms: sshPlatforms, successExitCodes: [0, 1], aliases: ['ssh-add -l', 'agent keys'] })
pack('ssh.agent.public', 'List SSH Agent Public Keys', 'List public keys currently loaded in the OS SSH agent', 'SSH', 'ssh-add', ['-L'], { supportedPlatforms: sshPlatforms, successExitCodes: [0, 1], aliases: ['ssh-add -L'] })
pack('ssh.agent.add', 'Load SSH Key into Agent', 'Load a validated SSH identity into the OS agent for a selected lifetime', 'SSH', 'ssh-add', [], { parameters: [name('keyName', 'Private key name (inside ~/.ssh)', 'id_ed25519'), { ...choice('lifetimeSeconds', 'Key lifetime', [...sshAgentLifetimes], 'unlimited'), required: false, optionLabels: sshAgentLifetimeLabels }], supportedPlatforms: sshPlatforms, mutation: true, risk: 'caution', interactive: true, aliases: ['ssh-add', 'load identity'] })
pack('ssh.agent.remove', 'Remove SSH Key from Agent', 'Remove one selected identity from the shared SSH agent without deleting its files', 'SSH', 'ssh-add', [], { parameters: [name('keyName', 'Key Basename', 'id_ed25519')], supportedPlatforms: sshPlatforms, mutation: true, risk: 'caution', interactive: true, aliases: ['ssh-add -d', 'remove agent key'] })
pack('ssh.agent.clear', 'Remove All SSH Agent Keys', 'Remove every identity from the shared SSH agent without deleting key files', 'SSH', 'ssh-add', ['-D'], { supportedPlatforms: sshPlatforms, mutation: true, risk: 'dangerous', interactive: true, aliases: ['ssh-add -D', 'clear agent', 'remove all keys'] })
const sshExamples: Record<string, string[]> = {
  'ssh.key.list': ['ls -la ~/.ssh'],
  'ssh.agent.start': ['eval "$(ssh-agent -s)" && ssh-add ~/.ssh/id_ed25519'],
  'ssh.key.generate': ['ssh-keygen -t ed25519 -a 64 -C "work-key" -f ~/.ssh/id_ed25519_work'],
  'ssh.key.comment': ['ssh-keygen -c -C "new@example.com" -f ~/.ssh/id_ed25519'],
  'ssh.key.fingerprint': ['ssh-keygen -E sha256 -lf ~/.ssh/id_ed25519.pub'],
  'ssh.agent.add': ['ssh-add ~/.ssh/id_ed25519', 'ssh-add -t 600 ~/.ssh/id_ed25519', 'ssh-add -t 3600 ~/.ssh/id_ed25519', 'ssh-add -t 28800 ~/.ssh/id_ed25519', 'ssh-add -t 86400 ~/.ssh/id_ed25519'],
  'ssh.agent.remove': ['ssh-add -d ~/.ssh/id_ed25519.pub'],
}
for (const definition of definitions) if (sshExamples[definition.id]) definition.examples = sshExamples[definition.id]
const permissionPlatforms: Definition['supportedPlatforms'] = ['darwin', 'linux']
const target = (defaultValue = '') => name('target', 'Repository-relative Path', defaultValue)
const aclTool = process.platform === 'darwin' ? 'chmod' : 'setfacl'
pack('permissions.inspect', 'Inspect File Permissions', 'Show permissions, owner and group for a file or directory', 'Permissions', 'ls', ['-ld', param('target')], { parameters: [target('.')], requiresRepository: true, supportedPlatforms: permissionPlatforms, aliases: ['permissions', 'owner group', 'xem quyền'] })
pack('permissions.chmod', 'Change File Permissions', 'Set octal or symbolic chmod permissions on one path', 'Permissions', 'chmod', [param('mode'), param('target')], { parameters: [name('mode', 'Permission Mode', '755'), target()], requiresRepository: true, risk: 'dangerous', mutation: true, supportedPlatforms: permissionPlatforms, aliases: ['chmod', 'chmod 755', 'chmod 644', 'chmod u+x'] })
pack('permissions.chown', 'Change File Owner', 'Change owner or owner:group on one path using your current OS permissions', 'Permissions', 'chown', [param('owner'), param('target')], { parameters: [name('owner', 'Owner or Owner:Group', ''), target()], requiresRepository: true, risk: 'dangerous', mutation: true, supportedPlatforms: permissionPlatforms, aliases: ['chown', 'ownership', 'đổi owner'] })
pack('permissions.acl.view', 'View File ACL', 'Inspect access control entries on one file or directory', 'Permissions', process.platform === 'darwin' ? 'ls' : 'getfacl', [process.platform === 'darwin' ? '-lde' : '--', param('target')], { parameters: [target('.')], requiresRepository: true, supportedPlatforms: permissionPlatforms, aliases: ['acl list', 'getfacl', 'ls -le'] })
const aclIdentity = [choice('principal', 'Principal Type', ['user', 'group']), name('identity', 'User or Group', '')]
pack('permissions.acl.add', 'Add File ACL Entry', 'Grant access to a user or group on one path', 'Permissions', aclTool, [], { parameters: [...aclIdentity, choice('access', 'Access', ['r', 'rw', 'rx', 'rwx']), target()], requiresRepository: true, risk: 'dangerous', mutation: true, supportedPlatforms: permissionPlatforms, aliases: ['setfacl', 'chmod +a', 'acl grant'] })
pack('permissions.acl.remove', 'Remove File ACL Entry', 'Remove a selected ACL entry from one path', 'Permissions', aclTool, [], { parameters: process.platform === 'darwin' ? [name('index', 'ACL Entry Index', '0'), target()] : [...aclIdentity, target()], requiresRepository: true, risk: 'dangerous', mutation: true, supportedPlatforms: permissionPlatforms, aliases: ['acl revoke', 'chmod -a', 'setfacl -x'] })
pack('permissions.acl.clear', 'Clear File ACL', 'Remove extended ACL entries from one path', 'Permissions', aclTool, [process.platform === 'darwin' ? '-N' : '-b', param('target')], { parameters: [target()], requiresRepository: true, risk: 'dangerous', mutation: true, supportedPlatforms: permissionPlatforms, aliases: ['acl clear', 'chmod -N', 'setfacl -b'] })
const aclExamples: Record<string, string[]> = process.platform === 'darwin' ? {
  'permissions.acl.add': ["chmod +a 'user:alice allow read,write' ./file.txt"],
  'permissions.acl.remove': ['chmod -a# 0 ./file.txt'],
} : {
  'permissions.acl.add': ['setfacl -m u:alice:rw- -- ./file.txt'],
  'permissions.acl.remove': ['setfacl -x u:alice -- ./file.txt'],
}
for (const definition of definitions) if (aclExamples[definition.id]) definition.examples = aclExamples[definition.id]
// CLI syntax checked against each vendor's official CLI reference.
// Codex: https://developers.openai.com/codex/cli/reference/
// Claude: https://code.claude.com/docs/en/cli-reference
// Gemini: https://geminicli.com/docs/cli/cli-reference/
// Antigravity: https://antigravity.google/docs/cli/reference
for (const [id, title, executable, resume] of [
  ['codex', 'Codex', 'codex', ['resume', '--last']],
  ['claude', 'Claude Code', 'claude', ['--continue']],
  ['gemini', 'Gemini CLI', 'gemini', ['--resume', 'latest']],
  ['antigravity', 'Antigravity CLI', 'agy', ['--continue']],
] as const) {
  const options = { supportedPlatforms: ['darwin', 'linux'] as Definition['supportedPlatforms'], aliases: [title.toLowerCase(), executable] }
  pack(`ai.${id}.help`, `${title} Help`, `Show ${title} command-line usage`, 'AI Developer CLI', executable, ['--help'], options)
  // The current agy reference/help does not advertise a version flag.
  if (id !== 'antigravity') pack(`ai.${id}.version`, `${title} Version`, `Show the installed ${title} version`, 'AI Developer CLI', executable, ['--version'], options)
  pack(`ai.${id}.start`, `Start ${title}`, `Open ${title} interactively in the selected repository`, 'AI Developer CLI', executable, [], { ...options, interactive: true, requiresRepository: true, risk: 'caution', mutation: true, network: true })
  pack(`ai.${id}.resume`, `Resume ${title}`, `Continue the most recent ${title} session in a terminal`, 'AI Developer CLI', executable, [...resume], { ...options, interactive: true, requiresRepository: true, risk: 'caution', mutation: true, network: true })
}
// Long-running tunnels and account changes use an explicitly confirmed terminal session.
for (const [action, title, args, parameters] of [
  ['quick', 'Start Quick Tunnel', ['tunnel', '--url', param('originUrl')], [name('originUrl', 'Local service URL', 'http://localhost:3000')]],
  ['run', 'Run Cloudflare Tunnel', ['tunnel', 'run', param('tunnel')], [name('tunnel', 'Tunnel name or UUID', 'my-tunnel')]],
  ['login', 'Cloudflare Tunnel Login', ['tunnel', 'login'], []],
  ['create', 'Create Cloudflare Tunnel', ['tunnel', 'create', param('tunnel')], [name('tunnel', 'Tunnel name', 'my-tunnel')]],
] as [string, string, Argument[], CommandParameter[]][]) pack(`cloudflared.${action}`, title, action === 'quick' ? 'Expose a local HTTP service through a temporary public URL' : action === 'run' ? 'Run a named tunnel using your existing cloudflared configuration' : action === 'login' ? 'Authenticate in your browser and save the Cloudflare account certificate' : 'Create a named tunnel and its local credential file', 'General', 'cloudflared', args, { parameters, interactive: true, mutation: true, network: true, risk: 'caution', supportedPlatforms: ['darwin', 'linux'] })
pack('cloudflared.list', 'List Cloudflare Tunnels', 'List tunnels in your authenticated Cloudflare account', 'General', 'cloudflared', ['tunnel', 'list'], { network: true })
pack('cloudflared.info', 'Cloudflare Tunnel Info', 'Inspect active connectors for a named tunnel', 'General', 'cloudflared', ['tunnel', 'info', param('tunnel')], { parameters: [name('tunnel', 'Tunnel name or UUID', 'my-tunnel')], network: true })
pack('cloudflared.version', 'Cloudflared Version', 'Show the installed cloudflared version', 'General', 'cloudflared', ['--version'])
pack('cloudflared.help', 'Cloudflare Tunnel Help', 'Show Cloudflare Tunnel CLI usage', 'General', 'cloudflared', ['tunnel', '--help'])
for (const [action, title, args, parameters] of [
  ['http', 'Start ngrok HTTP Tunnel', ['http', param('port')], [name('port', 'Local port', '3000')]],
  ['http.url', 'Start ngrok HTTP URL', ['http', param('originUrl')], [name('originUrl', 'Local service URL', 'http://localhost:3000')]],
  ['http.domain', 'Start ngrok Custom Domain', ['http', param('port'), '--url', param('publicUrl')], [name('port', 'Local port', '3000'), name('publicUrl', 'Public endpoint URL', 'https://example.ngrok.app')]],
  ['tcp', 'Start ngrok TCP Tunnel', ['tcp', param('port')], [name('port', 'Local port', '5432')]],
  ['start', 'Start Named ngrok Tunnel', ['start', param('tunnel')], [name('tunnel', 'Configured endpoint name', 'my-app')]],
  ['start.all', 'Start All ngrok Tunnels', ['start', '--all'], []],
] as [string, string, Argument[], CommandParameter[]][]) pack(`ngrok.${action}`, title, action.startsWith('start') ? 'Run endpoints defined in your existing ngrok configuration' : 'Forward traffic through ngrok to a local service', 'General', 'ngrok', args, { parameters, interactive: true, mutation: true, network: true, risk: 'caution', supportedPlatforms: ['darwin', 'linux'] })
pack('ngrok.config.check', 'Check ngrok Config', 'Validate the existing ngrok agent configuration', 'General', 'ngrok', ['config', 'check'])
pack('ngrok.version', 'ngrok Version', 'Show the installed ngrok agent version', 'General', 'ngrok', ['version'])
pack('ngrok.help', 'ngrok Help', 'Show ngrok CLI commands and usage', 'General', 'ngrok', ['help'])
const zshPlatforms: Definition['supportedPlatforms'] = ['darwin', 'linux']
pack('zsh.version', 'Zsh Version', 'Show the installed Zsh version', 'System', 'zsh', ['--version'], { supportedPlatforms: zshPlatforms })
pack('zsh.help', 'Zsh Help', 'Show Zsh invocation flags and options', 'System', 'zsh', ['--help'], { supportedPlatforms: zshPlatforms })
pack('zsh.start', 'Open Zsh', 'Open an interactive Zsh using your existing startup configuration', 'System', 'zsh', ['-i'], { supportedPlatforms: zshPlatforms, interactive: true, mutation: true, risk: 'caution' })
pack('zsh.source', 'Reload .zshrc', 'Source your .zshrc in a new interactive Zsh tab', 'System', 'zsh', ['-f', '-i'], { supportedPlatforms: zshPlatforms, interactive: true, mutation: true, risk: 'caution', aliases: ['source ~/.zshrc', 'source zshrc', 'reload zsh configuration'] })
pack('zsh.clean', 'Open Zsh Without User Startup Files', 'Open interactive Zsh with user startup files disabled', 'System', 'zsh', ['-f', '-i'], { supportedPlatforms: zshPlatforms, interactive: true, mutation: true, risk: 'caution', aliases: ['zsh clean', 'zsh no rc', 'zsh -f'] })
pack('zsh.path', 'Show Zsh PATH', 'List inherited PATH entries in a fresh Zsh without user startup files', 'System', 'zsh', ['-f', '-c', 'print -rl -- $path'], { supportedPlatforms: zshPlatforms })
pack('zsh.options', 'Show Zsh Options', 'Show options in a fresh Zsh without user startup files', 'System', 'zsh', ['-f', '-c', 'set -o'], { supportedPlatforms: zshPlatforms })
pack('zsh.keybindings', 'Show Zsh Default Keybindings', 'List default keybindings without loading your user configuration', 'System', 'zsh', ['-f', '-c', 'bindkey'], { supportedPlatforms: zshPlatforms })
pack('zsh.which', 'Find Command in Zsh', 'Find command locations or builtin definitions without executing the command', 'System', 'zsh', ['-f', '-c', 'whence -a -- "$1"', 'devcommand', param('commandName')], { parameters: [name('commandName', 'Command name', 'git')], supportedPlatforms: zshPlatforms, aliases: ['zsh which', 'zsh whence', 'find executable'] })
pack('zsh.syntax', 'Check Zsh Config Syntax', 'Parse a selected Zsh startup file without executing its commands', 'System', 'zsh', ['-f', '-n', '--', param('configFile')], { parameters: [choice('configFile', 'Config file', ['.zshrc', '.zprofile', '.zshenv', '.zlogin', '.zlogout'])], supportedPlatforms: zshPlatforms, aliases: ['zsh syntax', 'zshrc check', 'zsh -n'] })
const gitleaksPlatforms: Definition['supportedPlatforms'] = ['darwin', 'linux']
const gitleaksIgnoreParam = (): CommandParameter => ({ ...choice('ignore', 'Ignore files', [...gitleaksIgnoreOptions], 'none'), optionLabels: gitleaksIgnoreLabels, required: false })
const gitleaksCustomRulesParam = (): CommandParameter => ({ key: 'customRules', label: 'Custom Rules (TOML)', type: 'string', required: false, defaultValue: '' })
pack('gitleaks.staged', 'Scan Staged Changes for Secrets', 'Detect secrets in staged (uncommitted) changes using Gitleaks before they enter Git history', 'Security', 'gitleaks', ['git', '--staged', '--no-banner', '--no-color', '--verbose', '--platform', 'github', '--redact', '.'], { parameters: [gitleaksIgnoreParam(), gitleaksCustomRulesParam()], requiresRepository: true, supportedPlatforms: gitleaksPlatforms, successExitCodes: [0, 1], risk: 'caution', aliases: ['gitleaks staged', 'scan secrets staged', 'pre-commit secret scan', 'quét bí mật staged'] })
pack('gitleaks.git', 'Scan Git History for Secrets', 'Scan the full git commit history of the selected repository for exposed secrets and credentials', 'Security', 'gitleaks', ['git', '--no-banner', '--no-color', '--verbose', '--platform', 'github', '--redact', '.'], { parameters: [gitleaksIgnoreParam(), gitleaksCustomRulesParam()], requiresRepository: true, supportedPlatforms: gitleaksPlatforms, successExitCodes: [0, 1], risk: 'caution', aliases: ['gitleaks git', 'scan git history secrets', 'quét lịch sử git'] })
pack('gitleaks.dir', 'Scan Directory for Secrets', 'Scan files in the selected workspace directory for secrets without requiring a Git repository', 'Security', 'gitleaks', ['dir', '--no-banner', '--no-color', '--verbose', '--redact', '.'], { parameters: [gitleaksIgnoreParam(), gitleaksCustomRulesParam()], supportedPlatforms: gitleaksPlatforms, successExitCodes: [0, 1], risk: 'caution', aliases: ['gitleaks dir', 'scan files secrets', 'quét thư mục'] })
pack('gitleaks.version', 'Gitleaks Version', 'Show the installed Gitleaks version', 'Security', 'gitleaks', ['version'], { supportedPlatforms: gitleaksPlatforms, aliases: ['gitleaks version'] })
const dockerPlatforms: Definition['supportedPlatforms'] = ['darwin', 'win32', 'linux']
pack('docker.image.list', 'List Docker Images', 'List top-level images, their repository, tags and size', 'Docker', 'docker', ['images'], { supportedPlatforms: dockerPlatforms, aliases: ['docker images', 'list images', 'liệt kê images'] })
pack('docker.image.pull', 'Pull Docker Image', 'Download an image from a container registry to local storage', 'Docker', 'docker', ['pull', param('image')], { parameters: [name('image', 'Image name[:tag]', 'alpine:latest')], supportedPlatforms: dockerPlatforms, network: true, risk: 'caution', aliases: ['docker pull', 'pull image', 'tải image'] })
pack('docker.image.build', 'Build Docker Image', 'Build an image from a Dockerfile in the selected workspace', 'Docker', 'docker', ['build', '-t', param('tag'), '.'], { parameters: [name('tag', 'Image tag / name', 'my-app:latest')], requiresRepository: true, supportedPlatforms: dockerPlatforms, mutation: true, risk: 'caution', aliases: ['docker build', 'build image', 'build docker'] })
pack('docker.image.remove', 'Remove Docker Image', 'Remove one or more images from local Docker storage', 'Docker', 'docker', ['rmi', param('image')], { parameters: [name('image', 'Image name or ID', '')], supportedPlatforms: dockerPlatforms, mutation: true, risk: 'dangerous', aliases: ['docker rmi', 'docker image rm', 'xóa image'] })
pack('docker.container.ps', 'List Running Containers', 'Show currently running Docker containers', 'Docker', 'docker', ['ps'], { supportedPlatforms: dockerPlatforms, aliases: ['docker ps', 'running containers', 'container đang chạy'] })
pack('docker.container.psa', 'List All Containers', 'Show all containers including stopped and exited ones', 'Docker', 'docker', ['ps', '-a'], { supportedPlatforms: dockerPlatforms, aliases: ['docker ps -a', 'all containers', 'tất cả container'] })
pack('docker.container.run', 'Run Container (Detached)', 'Create and start a new container in the background', 'Docker', 'docker', ['run', '-d', param('image')], { parameters: [name('image', 'Image name', 'nginx:alpine')], supportedPlatforms: dockerPlatforms, mutation: true, risk: 'caution', aliases: ['docker run', 'docker run -d', 'chạy container'] })
pack('docker.container.start', 'Start Container', 'Start one or more stopped containers', 'Docker', 'docker', ['start', param('container')], { parameters: [name('container', 'Container name or ID', '')], supportedPlatforms: dockerPlatforms, mutation: true, risk: 'caution', aliases: ['docker start', 'start container', 'khởi động container'] })
pack('docker.container.stop', 'Stop Container', 'Stop one or more running containers', 'Docker', 'docker', ['stop', param('container')], { parameters: [name('container', 'Container name or ID', '')], supportedPlatforms: dockerPlatforms, mutation: true, risk: 'caution', aliases: ['docker stop', 'stop container', 'dừng container'] })
pack('docker.container.restart', 'Restart Container', 'Restart one or more running or stopped containers', 'Docker', 'docker', ['restart', param('container')], { parameters: [name('container', 'Container name or ID', '')], supportedPlatforms: dockerPlatforms, mutation: true, risk: 'caution', aliases: ['docker restart', 'restart container', 'khởi động lại container'] })
pack('docker.container.remove', 'Remove Container', 'Remove one or more stopped containers', 'Docker', 'docker', ['rm', param('container')], { parameters: [name('container', 'Container name or ID', '')], supportedPlatforms: dockerPlatforms, mutation: true, risk: 'dangerous', aliases: ['docker rm', 'delete container', 'xóa container'] })
pack('docker.debug.logs', 'Follow Container Logs', 'Stream live log output from a container in terminal', 'Docker', 'docker', ['logs', '-f', param('container')], { parameters: [name('container', 'Container name or ID', '')], supportedPlatforms: dockerPlatforms, interactive: true, aliases: ['docker logs', 'docker logs -f', 'xem logs container'] })
pack('docker.debug.exec', 'Container Shell Access', 'Open an interactive shell inside a running container', 'Docker', 'docker', ['exec', '-it', param('container'), param('shell')], { parameters: [name('container', 'Container name or ID', ''), choice('shell', 'Shell', ['sh', 'bash'], 'sh')], supportedPlatforms: dockerPlatforms, interactive: true, mutation: true, risk: 'caution', aliases: ['docker exec', 'docker exec -it', 'shell container', 'vào container'] })
pack('docker.debug.stats', 'Container Resource Stats', 'Display a live streaming overview of container CPU, memory and I/O usage', 'Docker', 'docker', ['stats'], { supportedPlatforms: dockerPlatforms, interactive: true, aliases: ['docker stats', 'container stats', 'cpu ram container'] })
pack('docker.compose.up', 'Compose Up (Detached)', 'Build, create and start containers for services in the background', 'Docker', 'docker', ['compose', 'up', '-d'], { requiresRepository: true, supportedPlatforms: dockerPlatforms, mutation: true, risk: 'caution', aliases: ['docker compose up', 'docker-compose up', 'docker compose up -d', 'khởi chạy services'] })
pack('docker.compose.build', 'Compose Up with Build', 'Rebuild images before starting service containers in the background', 'Docker', 'docker', ['compose', 'up', '-d', '--build'], { requiresRepository: true, supportedPlatforms: dockerPlatforms, mutation: true, risk: 'caution', aliases: ['docker compose up --build', 'compose build and up'] })
pack('docker.compose.down', 'Compose Down', 'Stop and remove containers, networks and volumes created by compose up', 'Docker', 'docker', ['compose', 'down'], { requiresRepository: true, supportedPlatforms: dockerPlatforms, mutation: true, risk: 'dangerous', aliases: ['docker compose down', 'docker-compose down', 'dừng services'] })
pack('docker.compose.logs', 'Follow Compose Logs', 'Stream live log output from all services defined in the compose file', 'Docker', 'docker', ['compose', 'logs', '-f'], { requiresRepository: true, supportedPlatforms: dockerPlatforms, interactive: true, aliases: ['docker compose logs', 'docker compose logs -f', 'xem logs compose'] })
pack('docker.system.df', 'Docker Disk Usage', 'Show Docker disk space used by images, containers, volumes and build cache', 'Docker', 'docker', ['system', 'df'], { supportedPlatforms: dockerPlatforms, aliases: ['docker system df', 'docker disk', 'kiểm tra dung lượng docker'] })
pack('docker.system.prune', 'Prune Unused Docker Data', 'Remove unused containers, networks, dangling images and build cache', 'Docker', 'docker', ['system', 'prune', '-f'], { supportedPlatforms: dockerPlatforms, mutation: true, risk: 'dangerous', aliases: ['docker system prune', 'docker prune', 'dọn dẹp docker'] })
const multipassPlatforms: Definition['supportedPlatforms'] = ['darwin', 'win32', 'linux']
pack('multipass.setup.install', 'Install Multipass', 'Install Multipass on macOS using Homebrew Cask', 'Multipass', 'brew', ['install', '--cask', 'multipass'], { supportedPlatforms: ['darwin'], interactive: true, mutation: true, network: true, risk: 'caution', aliases: ['brew install multipass', 'brew install --cask multipass', 'cài đặt multipass'] })
pack('multipass.setup.upgrade', 'Upgrade Multipass', 'Upgrade Multipass on macOS using Homebrew Cask', 'Multipass', 'brew', ['upgrade', '--cask', 'multipass'], { supportedPlatforms: ['darwin'], interactive: true, mutation: true, network: true, risk: 'caution', aliases: ['brew upgrade multipass', 'brew upgrade --cask multipass', 'cập nhật multipass'] })
pack('multipass.setup.version', 'Multipass Version', 'Show the installed Multipass CLI and daemon versions', 'Multipass', 'multipass', ['version'], { supportedPlatforms: multipassPlatforms, aliases: ['multipass version', 'kiểm tra phiên bản multipass'] })
pack('multipass.setup.help', 'Multipass Help', 'Display available Multipass CLI commands', 'Multipass', 'multipass', ['help'], { supportedPlatforms: multipassPlatforms, aliases: ['multipass help', 'danh sách lệnh multipass'] })
pack('multipass.setup.help.command', 'Multipass Command Help', 'Show detailed usage instructions for a specific Multipass command', 'Multipass', 'multipass', ['help', param('subcommand')], { parameters: [name('subcommand', 'Subcommand', 'launch')], supportedPlatforms: multipassPlatforms, aliases: ['multipass help launch', 'hướng dẫn lệnh multipass'] })
pack('multipass.setup.find', 'Find Multipass Images', 'List available Ubuntu images and blueprints that can be launched', 'Multipass', 'multipass', ['find'], { supportedPlatforms: multipassPlatforms, network: true, aliases: ['multipass find', 'ubuntu images', 'danh sách ubuntu image'] })
pack('multipass.create.launch', 'Launch Multipass Instance', 'Create and start a new Ubuntu virtual machine with default resources', 'Multipass', 'multipass', ['launch', '--name', param('instance')], { parameters: [name('instance', 'Instance Name', 'my-server')], supportedPlatforms: multipassPlatforms, interactive: true, mutation: true, network: true, risk: 'caution', aliases: ['multipass launch', 'create vm', 'tạo máy ảo multipass'] })
pack('multipass.create.custom', 'Launch Custom Multipass Instance', 'Create a new Ubuntu virtual machine with custom image, CPU, memory and disk', 'Multipass', 'multipass', ['launch', param('image'), '--name', param('instance'), '--cpus', param('cpus'), '--memory', param('memory'), '--disk', param('disk')], { parameters: [name('image', 'Ubuntu Image', '24.04'), name('instance', 'Instance Name', 'coolify'), name('cpus', 'CPUs', '2'), name('memory', 'Memory (e.g. 4G)', '4G'), name('disk', 'Disk Size (e.g. 40G)', '40G')], supportedPlatforms: multipassPlatforms, interactive: true, mutation: true, network: true, risk: 'caution', aliases: ['multipass launch custom', 'multipass launch 24.04', 'tạo máy ảo tùy chỉnh'] })
pack('multipass.instance.list', 'List Multipass Instances', 'List all created Multipass virtual machines and their status', 'Multipass', 'multipass', ['list'], { supportedPlatforms: multipassPlatforms, aliases: ['multipass list', 'danh sách máy ảo'] })
pack('multipass.instance.info', 'Multipass Instance Info', 'Display detailed resource and network information for one virtual machine', 'Multipass', 'multipass', ['info', param('instance')], { parameters: [name('instance', 'Instance Name', 'coolify')], supportedPlatforms: multipassPlatforms, aliases: ['multipass info', 'thông tin máy ảo'] })
pack('multipass.instance.info.all', 'All Multipass Instances Info', 'Display detailed information for all virtual machines', 'Multipass', 'multipass', ['info', '--all'], { supportedPlatforms: multipassPlatforms, aliases: ['multipass info --all', 'thông tin tất cả máy ảo'] })
pack('multipass.instance.start', 'Start Multipass Instance', 'Start a stopped or suspended virtual machine', 'Multipass', 'multipass', ['start', param('instance')], { parameters: [name('instance', 'Instance Name', 'coolify')], supportedPlatforms: multipassPlatforms, mutation: true, risk: 'caution', aliases: ['multipass start', 'khởi động máy ảo'] })
pack('multipass.instance.stop', 'Stop Multipass Instance', 'Stop a running virtual machine', 'Multipass', 'multipass', ['stop', param('instance')], { parameters: [name('instance', 'Instance Name', 'coolify')], supportedPlatforms: multipassPlatforms, mutation: true, risk: 'caution', aliases: ['multipass stop', 'tắt máy ảo'] })
pack('multipass.instance.restart', 'Restart Multipass Instance', 'Restart a virtual machine', 'Multipass', 'multipass', ['restart', param('instance')], { parameters: [name('instance', 'Instance Name', 'coolify')], supportedPlatforms: multipassPlatforms, mutation: true, risk: 'caution', aliases: ['multipass restart', 'khởi động lại máy ảo'] })
pack('multipass.instance.suspend', 'Suspend Multipass Instance', 'Suspend a running virtual machine and preserve its memory state', 'Multipass', 'multipass', ['suspend', param('instance')], { parameters: [name('instance', 'Instance Name', 'coolify')], supportedPlatforms: multipassPlatforms, mutation: true, risk: 'caution', aliases: ['multipass suspend', 'tạm ngưng máy ảo'] })
pack('multipass.instance.start.all', 'Start All Multipass Instances', 'Start all stopped or suspended virtual machines', 'Multipass', 'multipass', ['start', '--all'], { supportedPlatforms: multipassPlatforms, mutation: true, risk: 'caution', aliases: ['multipass start --all', 'khởi động tất cả máy ảo'] })
pack('multipass.instance.stop.all', 'Stop All Multipass Instances', 'Stop all running virtual machines', 'Multipass', 'multipass', ['stop', '--all'], { supportedPlatforms: multipassPlatforms, mutation: true, risk: 'caution', aliases: ['multipass stop --all', 'tắt tất cả máy ảo'] })
pack('multipass.instance.restart.all', 'Restart All Multipass Instances', 'Restart all running virtual machines', 'Multipass', 'multipass', ['restart', '--all'], { supportedPlatforms: multipassPlatforms, mutation: true, risk: 'caution', aliases: ['multipass restart --all', 'khởi động lại tất cả máy ảo'] })
pack('multipass.instance.delete', 'Delete Multipass Instance', 'Mark a virtual machine for deletion; recover it or run purge to remove permanently', 'Multipass', 'multipass', ['delete', param('instance')], { parameters: [name('instance', 'Instance Name', 'my-server')], supportedPlatforms: multipassPlatforms, mutation: true, risk: 'dangerous', aliases: ['multipass delete', 'đánh dấu xóa máy ảo', 'xóa máy ảo'] })
pack('multipass.instance.purge', 'Purge Deleted Multipass Instances', 'Permanently remove all virtual machines that have been marked for deletion', 'Multipass', 'multipass', ['purge'], { supportedPlatforms: multipassPlatforms, mutation: true, risk: 'dangerous', aliases: ['multipass purge', 'xóa vĩnh viễn máy ảo'] })
pack('multipass.shell.open', 'Open Multipass Shell', 'Open an interactive terminal shell inside a virtual machine; type exit inside the VM to leave', 'Multipass', 'multipass', ['shell', param('instance')], { parameters: [name('instance', 'Instance Name', 'coolify')], supportedPlatforms: multipassPlatforms, interactive: true, mutation: true, risk: 'caution', aliases: ['multipass shell', 'vm shell', 'truy cập terminal máy ảo'] })
pack('multipass.shell.exit', 'Exit Multipass VM Shell', 'Exit an active terminal session inside a Multipass virtual machine and return to the host shell', 'Multipass', 'sh', ['-c', 'exit'], { supportedPlatforms: ['darwin', 'linux'], aliases: ['exit', 'exit vm', 'thoát khỏi máy ảo', 'thoát máy ảo'] })
definitions[definitions.length - 1].examples = ['exit']
export const registry: readonly Definition[] = definitions
export function getDefinition(id: string): Definition {
  const definition = registry.find((entry) => entry.id === id)
  if (!definition) throw new PublicError('Unknown built-in command.')
  return definition
}
export function validateParams(definition: Definition, input: Record<string, unknown>): Record<string, string> {
  const fields: Record<string, z.ZodType> = {}
  for (const field of definition.parameters) {
    const schema = field.options ? z.enum(field.options as [string, ...string[]]) : z.string().min(field.required ? 1 : 0).max(field.key === 'customRules' ? 16384 : 2048).refine((value) => !hasControlCharacters(field.key === 'customRules' ? value.replace(/[\n\r\t]/g, '') : value))
    fields[field.key] = field.required ? schema : schema.optional().default(field.defaultValue ?? '')
  }
  const result = z.object(fields).strict().safeParse(input)
  if (!result.success) throw new PublicError('Fill in all required parameters using valid values.')
  const values = result.data as Record<string, string>
  if (definition.id.startsWith('cloudflared.') || definition.id.startsWith('ngrok.')) {
    if (values.tunnel && !/^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$/.test(values.tunnel)) throw new PublicError('Use a tunnel name or UUID without options, paths or whitespace.')
    if (values.publicUrl) {
      let valid = false
      try { const url = new URL(values.publicUrl); valid = url.protocol === 'https:' && /^[A-Za-z0-9][A-Za-z0-9.-]*\.[A-Za-z]{2,}$/.test(url.hostname) && !url.username && !url.password && !url.port && url.pathname === '/' && !url.search && !url.hash } catch { /* Invalid endpoint is rejected below. */ }
      if (!valid || /[\s\\]/.test(values.publicUrl)) throw new PublicError('Use an HTTPS endpoint URL without credentials, a port, path or query parameters.')
    }
    if (values.originUrl) {
      let valid = false
      try { const url = new URL(values.originUrl); valid = ['http:', 'https:'].includes(url.protocol) && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) && !url.username && !url.password && !url.search && !url.hash } catch { /* Invalid URL is rejected below. */ }
      if (!valid || /[\s\\]/.test(values.originUrl)) throw new PublicError('Use a local HTTP(S) URL, such as http://localhost:3000, without credentials or query parameters.')
    }
  }
  if (definition.id.startsWith('find.')) {
    if (values.extension && !/^[A-Za-z0-9][A-Za-z0-9._+-]{0,39}$/.test(values.extension)) throw new PublicError('Use an extension without a leading dot, wildcard or path separator.')
    if (values.size && !/^[1-9]\d{0,5}[ckMG]$/.test(values.size)) throw new PublicError('Use a positive size with c, k, M or G, such as 100M.')
    if (values.pattern?.includes('/')) throw new PublicError('Use a filename pattern without directory separators. Choose the search directory separately.')
  }
  if (definition.id === 'zsh.which' && !/^[A-Za-z0-9_][A-Za-z0-9_.+-]{0,79}$/.test(values.commandName)) throw new PublicError('Use a command name without options, paths, whitespace or shell expressions.')
  if (definition.category === 'Permissions') {
    const identity = /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,79}$/
    if (values.mode?.startsWith('-')) throw new PublicError('Specify who to change, for example u-w or go-r.')
    if (values.mode && !/^(?:0?[0-7]{3}|(?:[ugoa]*[+\-=][rwxX]+)(?:,[ugoa]*[+\-=][rwxX]+)*)$/.test(values.mode)) throw new PublicError('Use a mode such as 755, 0644 or u+x,go-w.')
    if (values.owner && (!/^[^:]+(?::[^:]+)?$/.test(values.owner) || !values.owner.split(':').every((part) => identity.test(part)))) throw new PublicError('Use an OS owner or owner:group without options or whitespace.')
    if (values.identity && !identity.test(values.identity)) throw new PublicError('Use a valid OS user or group name.')
    if (values.index && !/^(?:0|[1-9]\d{0,3})$/.test(values.index)) throw new PublicError('Use a non-negative ACL entry index.')
  }
  if (definition.category === 'SSH') {
    if (values.host && !/^(?:[A-Za-z0-9][A-Za-z0-9_.-]{0,252}|[a-fA-F0-9:]+)$/.test(values.host)) throw new PublicError('Use a hostname, IPv4/IPv6 address or SSH alias without options, whitespace or commands.')
    if (values.user && !/^[A-Za-z0-9_][A-Za-z0-9_.-]{0,63}$/.test(values.user)) throw new PublicError('Use a valid SSH username.')
    if (values.keyName && (!/^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/.test(values.keyName) || values.keyName.endsWith('.pub'))) throw new PublicError('Use a key basename from your SSH directory, without a path or .pub suffix.')
    if (values.comment && values.comment.length > 120) throw new PublicError('Keep the public comment within 120 characters.')
  }
  if (definition.category === 'Docker') {
    if (values.container && (!/^[A-Za-z0-9][A-Za-z0-9_.-]{0,127}$/.test(values.container) || values.container.startsWith('-'))) throw new PublicError('Use a valid container name or container ID without options or whitespace.')
    if (values.image && (!/^[A-Za-z0-9][A-Za-z0-9_./:=-]{0,255}$/.test(values.image) || values.image.startsWith('-'))) throw new PublicError('Use a valid Docker image reference without options or whitespace.')
    if (values.tag && (!/^[A-Za-z0-9][A-Za-z0-9_./:=-]{0,255}$/.test(values.tag) || values.tag.startsWith('-'))) throw new PublicError('Use a valid Docker image tag or name without options or whitespace.')
  }
  if (definition.category === 'Multipass') {
    if (values.instance && !/^[A-Za-z0-9][A-Za-z0-9-]{0,62}$/.test(values.instance)) throw new PublicError('Use a valid Multipass instance name (letters, digits and hyphens, starting with a letter or digit).')
    if (values.image && !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(values.image)) throw new PublicError('Use a valid Ubuntu image name or version (e.g. 24.04, lts, noble) without options or whitespace.')
    if (values.cpus && !/^[1-9]\d{0,2}$/.test(values.cpus)) throw new PublicError('Use a positive integer for CPU count (e.g. 2).')
    if (values.memory && !/^[1-9]\d{0,7}(?:[KMGT]i?B?|[kmg])?$/i.test(values.memory)) throw new PublicError('Use a valid memory size such as 512M, 4G or 4096M.')
    if (values.disk && !/^[1-9]\d{0,7}(?:[KMGT]i?B?|[kmg])?$/i.test(values.disk)) throw new PublicError('Use a valid disk size such as 10G or 40G.')
    if (values.subcommand && !/^[a-z][a-z0-9-]{0,39}$/.test(values.subcommand)) throw new PublicError('Use a valid Multipass subcommand name such as launch, list or shell.')
  }
  if (values.pid && (!/^[1-9]\d{0,9}$/.test(values.pid) || Number(values.pid) <= 1 || Number(values.pid) > 2147483647)) throw new PublicError('Use a positive process PID greater than 1.')
  if (values.port && (!/^\d{1,5}$/.test(values.port) || Number(values.port) < 1 || Number(values.port) > 65535)) throw new PublicError('Use a numeric TCP port from 1 to 65535.')
  for (const key of ['name', 'newName']) if (values[key] && !/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/.test(values[key])) throw new PublicError('Remote names must start with a letter or digit and contain only letters, digits, dot, underscore or dash.')
  for (const key of ['branch', 'newBranch', 'ref']) if (values[key] && (!/^[A-Za-z0-9][A-Za-z0-9/._~-]*(?:\^[0-9]*)?$/.test(values[key]) || values[key].includes('..') || values[key].includes('//') || values[key].endsWith('.lock'))) throw new PublicError('Use a valid branch name or commit reference, without options or revision ranges.')
  if (values.expectedOid && !/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(values.expectedOid)) throw new PublicError('Expected stash commit must be a full Git object ID.')
  if (values.stash && !/^stash@\{\d{1,4}\}$/.test(values.stash)) throw new PublicError('Use a stash reference such as stash@{0}.')
  if (values.url) {
    const ssh = /^(?:[A-Za-z0-9_.-]+@)?[A-Za-z0-9][A-Za-z0-9.-]*:[A-Za-z0-9_./~-]+$/.test(values.url) && !values.url.includes('://')
    let secure = false
    try { const url = new URL(values.url); secure = ['https:', 'ssh:'].includes(url.protocol) && /^(?:[A-Za-z0-9][A-Za-z0-9.-]*|\[[A-Fa-f0-9:]+\])$/.test(url.hostname) && /^\/[A-Za-z0-9_./~+-]+$/.test(url.pathname) && !url.password && (!url.username || (url.protocol === 'ssh:' && /^[A-Za-z0-9_.-]+$/.test(url.username))) && !url.search && !url.hash } catch { /* SCP-style SSH URLs are checked above. */ }
    if ((!ssh && !secure) || /[\s\\]/.test(values.url) || /gh[pousr]_|github_pat_|token[=:]/i.test(values.url)) throw new PublicError('Use a credential-free HTTPS or SSH remote URL, without query parameters, fragments or whitespace.')
  }
  for (const field of definition.parameters) if (!field.sensitive && redact(values[field.key]) !== values[field.key]) throw new PublicError('Remove tokens or credentials from command parameters.')
  return values
}
export function expand(definition: Definition, params: Record<string, string>): string[] {
  return definition.arguments.map((arg) => typeof arg === 'string' ? arg : ('flag' in arg ? arg.flag : '') + params[arg.param])
}
export function quotePosix(value: string): string { return /^[A-Za-z0-9_./:@+-]+$/.test(value) ? value : `'${value.replace(/'/g, "'\\''")}'` }
export function displayCommand(executable: string, argv: string[]): string { return [executable, ...argv].map(quotePosix).join(' ') }
