import { cac } from 'cac'
import { CliUx } from '@oclif/core'

import verifyByTitle from './commands/verify-by-title'
import guru from './lib/guruClient'

jest.mock('./config', () => ({ has: () => true }))
jest.mock('@oclif/core', () => ({
    CliUx: { ux: { action: { start: jest.fn(), stop: jest.fn() }, confirm: jest.fn() } },
}))
jest.mock('./lib/guruClient', () => ({
    getAllCardsRaw: async () => [
        { title: 'Getting Started', collection: 'Docs' },
        { title: 'Getting Started Today', collection: 'Docs' },
        { title: 'GETTING STARTED', collection: 'docs' },
    ],
    _convertCardModel: (card: unknown) => card,
    verifyCardByID: jest.fn(),
}))

async function run(...args: string[]): Promise<void> {
    const cli = cac('guru-cli')
    await verifyByTitle(cli)
    cli.parse(['node', 'guru-cli', 'verify-by-title', ...args], { run: false })
    await cli.runMatchedCommand()
}

describe('verify-by-title', () => {
    beforeEach(() => {
        jest.clearAllMocks()
        jest.spyOn(console, 'log').mockImplementation(() => undefined)
        jest.mocked(CliUx.ux.confirm).mockResolvedValue(true)
    })

    afterEach(() => jest.restoreAllMocks())

    it('matches the full title case-sensitively by default', async () => {
        await run('getting started')
        expect(CliUx.ux.confirm).not.toHaveBeenCalled()
        expect(guru.verifyCardByID).not.toHaveBeenCalled()

        await run('Getting Started')
        expect(guru.verifyCardByID).toHaveBeenCalledTimes(1)
        expect(guru.verifyCardByID).toHaveBeenCalledWith({
            title: 'Getting Started',
            collection: 'Docs',
        })
    })

    it.each(['-i', '--ignore-case'])(
        'ignores title case with %s but keeps the collection exact',
        async (flag) => {
            await run(flag, '--collection', 'Docs', 'getting started')
            expect(guru.verifyCardByID).toHaveBeenCalledTimes(1)
            expect(guru.verifyCardByID).toHaveBeenCalledWith({
                title: 'Getting Started',
                collection: 'Docs',
            })
        },
    )

    it('still asks for confirmation and respects a refusal', async () => {
        jest.mocked(CliUx.ux.confirm).mockResolvedValue(false)
        await run('getting started', '-i')
        expect(CliUx.ux.confirm).toHaveBeenCalledTimes(1)
        expect(guru.verifyCardByID).not.toHaveBeenCalled()
    })

    it('does not consume a title immediately after --ignore-case', async () => {
        await run('--ignore-case', 'getting started')
        expect(guru.verifyCardByID).toHaveBeenCalledTimes(2)
    })
})
