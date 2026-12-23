import albaridbankLogo from '../../Banques PNG/albaridbank.png'
import awbLogo from '../../Banques PNG/awb.png'
import bcpLogo from '../../Banques PNG/bcp.png'
import bmciLogo from '../../Banques PNG/bmci.png'
import boaLogo from '../../Banques PNG/boa.png'
import cdmLogo from '../../Banques PNG/cdm.png'
import cihLogo from '../../Banques PNG/cih.png'
import sahamBankLogo from '../../Banques PNG/saham_bank.png'

interface Props {
  bankCode: string
  bankName: string
}

const BANK_LOGOS = [
  { src: albaridbankLogo, aliases: ['ALBARIDBANK', 'ALBARID'] },
  { src: awbLogo, aliases: ['AWB', 'ATTIJARIWAFA'] },
  { src: bcpLogo, aliases: ['BCP', 'BANQUECENTRALEPOPULAIRE', 'BANQUEPOPULAIRE'] },
  { src: bmciLogo, aliases: ['BMCI', 'BANQUEMAROCAINEDUCOMMERCEETDELINDUSTRIE'] },
  { src: boaLogo, aliases: ['BOA', 'BANKOFAFRICA'] },
  { src: cdmLogo, aliases: ['CDM', 'CREDITDUMAROC'] },
  { src: cihLogo, aliases: ['CIH', 'CIHBANK'] },
  { src: sahamBankLogo, aliases: ['SAHAM', 'SAHAMBANK'] },
]

function normalizeBankName(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
}

function findBankLogo(bankCode: string, bankName: string) {
  const identifiers = [bankCode, bankName].map(normalizeBankName).filter(Boolean)
  return BANK_LOGOS.find(({ aliases }) =>
    identifiers.some((identifier) => aliases.some((alias) => identifier === alias || identifier.includes(alias))),
  )?.src
}

export function BankLogo({ bankCode, bankName }: Props) {
  const logo = findBankLogo(bankCode, bankName)
  if (!logo) return null

  return (
    <span className="flex h-16 w-40 shrink-0 items-center justify-center rounded-lg border border-zinc-100 bg-white p-1.5">
      <img src={logo} alt="" aria-hidden="true" className="max-h-full max-w-full object-contain" />
    </span>
  )
}
