import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowUpRight,
  Banknote,
  CreditCard,
  Landmark,
  Link2,
  PiggyBank,
  Plus,
  Power,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import type {
  AccountTransfer,
  AccountType,
  CardNetwork,
  CardType,
  CurrencyCode,
  ExpenseItem,
  FinancialAccount,
  PaymentCard,
} from '../types/workspace';
import {
  ACCOUNT_TYPE_LABELS,
  CARD_TYPE_LABELS,
  formatMoney,
  formatShortDateIT,
  getCurrencySymbol,
} from '../utils/formatters';
import { getTodayISO } from '../utils/storage';

interface AccountsCardsPanelProps {
  accounts: FinancialAccount[];
  cards: PaymentCard[];
  transfers: AccountTransfer[];
  expenses: ExpenseItem[];
  currency: CurrencyCode;
  onAddAccount: (account: Omit<FinancialAccount, 'id'>) => void;
  onUpdateAccount: (id: string, patch: Partial<FinancialAccount>) => void;
  onAdjustAccountBalance: (id: string, delta: number, reason?: string) => void;
  onDeleteAccount: (id: string) => void;
  onAddCard: (card: Omit<PaymentCard, 'id'>) => void;
  onUpdateCard: (id: string, patch: Partial<PaymentCard>) => void;
  onDeleteCard: (id: string) => void;
  onAddTransfer: (transfer: Omit<AccountTransfer, 'id'>) => void;
  onDeleteTransfer: (id: string) => void;
}

const ACCOUNT_TYPES: AccountType[] = ['bank', 'cash', 'savings', 'prepaid'];
const CARD_TYPES: CardType[] = ['debit', 'credit', 'prepaid', 'virtual'];
const CARD_NETWORKS: CardNetwork[] = ['Mastercard', 'Visa', 'Bancomat', 'Amex', 'Altro'];

const ACCENT_RING: Record<FinancialAccount['color'], string> = {
  blue: 'border-l-blue-600',
  emerald: 'border-l-emerald-600',
  amber: 'border-l-amber-500',
  slate: 'border-l-slate-500',
};

function AccountIcon({ type }: { type: AccountType }) {
  switch (type) {
    case 'cash':
      return <Banknote className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />;
    case 'savings':
      return <PiggyBank className="h-4 w-4 text-amber-600 dark:text-amber-400" />;
    case 'prepaid':
      return <Wallet className="h-4 w-4 text-slate-600 dark:text-slate-300" />;
    default:
      return <Landmark className="h-4 w-4 text-blue-600 dark:text-blue-400" />;
  }
}

export const AccountsCardsPanel: React.FC<AccountsCardsPanelProps> = ({
  accounts,
  cards,
  transfers,
  expenses,
  currency,
  onAddAccount,
  onUpdateAccount,
  onAdjustAccountBalance,
  onDeleteAccount,
  onAddCard,
  onUpdateCard,
  onDeleteCard,
  onAddTransfer,
  onDeleteTransfer,
}) => {
  const today = getTodayISO();
  const currentMonth = today.slice(0, 7);
  const sym = getCurrencySymbol(currency);

  const [showNewAccount, setShowNewAccount] = useState(false);
  const [accName, setAccName] = useState('');
  const [accType, setAccType] = useState<AccountType>('bank');
  const [accInstitution, setAccInstitution] = useState('');
  const [accIban4, setAccIban4] = useState('');
  const [accBalance, setAccBalance] = useState('');
  const [accNotes, setAccNotes] = useState('');

  const [adjustingAccId, setAdjustingAccId] = useState<string | null>(null);
  const [adjustAmount, setAdjustAmount] = useState('');
  const [adjustSign, setAdjustSign] = useState<'in' | 'out' | 'set'>('in');

  const [showNewCard, setShowNewCard] = useState(false);
  const [cardName, setCardName] = useState('');
  const [cardType, setCardType] = useState<CardType>('debit');
  const [cardNetwork, setCardNetwork] = useState<CardNetwork>('Mastercard');
  const [cardLast4, setCardLast4] = useState('');
  const [cardAccountId, setCardAccountId] = useState(accounts[0]?.id || '');
  const [cardLimit, setCardLimit] = useState('');

  const [showTransfer, setShowTransfer] = useState(false);
  const [trFrom, setTrFrom] = useState(accounts[0]?.id || '');
  const [trTo, setTrTo] = useState(accounts[1]?.id || accounts[0]?.id || '');
  const [trAmount, setTrAmount] = useState('');
  const [trDate, setTrDate] = useState(today);
  const [trNotes, setTrNotes] = useState('');

  const cardMonthlySpent = useMemo(() => {
    const map: Record<string, number> = {};
    expenses
      .filter((e) => e.date.startsWith(currentMonth) && e.cardId)
      .forEach((e) => {
        if (e.cardId) map[e.cardId] = (map[e.cardId] || 0) + e.amount;
      });
    return map;
  }, [expenses, currentMonth]);

  const accountMonthlySpent = useMemo(() => {
    const map: Record<string, number> = {};
    expenses
      .filter((e) => e.date.startsWith(currentMonth) && e.accountId)
      .forEach((e) => {
        if (e.accountId) map[e.accountId] = (map[e.accountId] || 0) + e.amount;
      });
    return map;
  }, [expenses, currentMonth]);

  const totals = useMemo(() => {
    let totalAll = 0;
    let totalBank = 0;
    let totalCash = 0;
    let totalSavings = 0;
    accounts.forEach((a) => {
      totalAll += a.balance;
      if (a.type === 'cash') totalCash += a.balance;
      else if (a.type === 'savings') totalSavings += a.balance;
      else totalBank += a.balance;
    });
    return { totalAll, totalBank, totalCash, totalSavings };
  }, [accounts]);

  const handleCreateAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!accName.trim()) return;
    const balance = parseFloat(accBalance.replace(',', '.')) || 0;
    const color: FinancialAccount['color'] =
      accType === 'cash'
        ? 'emerald'
        : accType === 'savings'
        ? 'amber'
        : accType === 'prepaid'
        ? 'slate'
        : 'blue';
    onAddAccount({
      name: accName.trim(),
      type: accType,
      institution: accInstitution.trim() || (accType === 'cash' ? 'Contanti' : undefined),
      ibanLast4: accIban4.replace(/\D/g, '').slice(-4) || undefined,
      balance,
      color,
      notes: accNotes.trim() || undefined,
    });
    setAccName('');
    setAccInstitution('');
    setAccIban4('');
    setAccBalance('');
    setAccNotes('');
    setShowNewAccount(false);
  };

  const handleApplyAdjustment = (acc: FinancialAccount) => {
    const val = parseFloat(adjustAmount.replace(',', '.'));
    if (!Number.isFinite(val)) return;
    if (adjustSign === 'set') {
      onUpdateAccount(acc.id, { balance: val });
    } else {
      const delta = adjustSign === 'in' ? Math.abs(val) : -Math.abs(val);
      onAdjustAccountBalance(acc.id, delta, adjustSign === 'in' ? 'Entrata / Accredito' : 'Rettifica uscita');
    }
    setAdjustingAccId(null);
    setAdjustAmount('');
  };

  const handleCreateCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cardName.trim()) return;
    const linkedId = cardAccountId || accounts[0]?.id || '';
    const parsedLimit = parseFloat(cardLimit.replace(',', '.'));
    onAddCard({
      name: cardName.trim(),
      cardType,
      network: cardNetwork,
      last4: cardLast4.replace(/\D/g, '').slice(-4) || '0000',
      linkedAccountId: linkedId,
      monthlyLimit: Number.isFinite(parsedLimit) && parsedLimit > 0 ? parsedLimit : undefined,
      active: true,
    });
    setCardName('');
    setCardLast4('');
    setCardLimit('');
    setShowNewCard(false);
  };

  const handleCreateTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(trAmount.replace(',', '.'));
    const fromId = trFrom || accounts[0]?.id;
    const toId = trTo || accounts[1]?.id;
    if (!fromId || !toId || fromId === toId || !Number.isFinite(amount) || amount <= 0) return;
    onAddTransfer({
      fromAccountId: fromId,
      toAccountId: toId,
      amount,
      date: trDate,
      notes: trNotes.trim() || undefined,
    });
    setTrAmount('');
    setTrNotes('');
    setShowTransfer(false);
  };

  const getAccountName = (id: string) =>
    accounts.find((a) => a.id === id)?.name || 'Conto rimosso';

  return (
    <div className="space-y-6">
      {/* Riepilogo Saldi */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-3.5 sm:p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Patrimonio Totale</span>
            <Wallet className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          </div>
          <p className="mt-1.5 font-mono text-lg sm:text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {formatMoney(totals.totalAll, currency)}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {accounts.length} {accounts.length === 1 ? 'conto' : 'conti'} · {cards.filter((c) => c.active).length} carte attive
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-3.5 sm:p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Conti &amp; Prepagate</span>
            <Landmark className="h-4 w-4 text-blue-500" />
          </div>
          <p className="mt-1.5 font-mono text-lg sm:text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {formatMoney(totals.totalBank, currency)}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">Disponibilità corrente</p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-3.5 sm:p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Contanti</span>
            <Banknote className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-1.5 font-mono text-lg sm:text-2xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
            {formatMoney(totals.totalCash, currency)}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">Portafoglio fisico</p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-3.5 sm:p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Risparmi</span>
            <PiggyBank className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-1.5 font-mono text-lg sm:text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {formatMoney(totals.totalSavings, currency)}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">Depositi &amp; riserve</p>
        </div>
      </div>

      {/* Sezione Conti & Contanti */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Conti Bancari, Contanti &amp; Risparmi
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              I saldi si aggiornano automaticamente quando registri spese con conto, contanti o carte collegate
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {accounts.length >= 2 && (
              <button
                type="button"
                onClick={() => {
                  setShowTransfer((p) => !p);
                  if (!trFrom && accounts[0]) setTrFrom(accounts[0].id);
                  if ((!trTo || trTo === trFrom) && accounts[1]) setTrTo(accounts[1].id);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ArrowLeftRight className="h-3.5 w-3.5 text-blue-500" />
                Giroconto / Prelievo
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowNewAccount((p) => !p)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Nuovo Conto / Contanti
            </button>
          </div>
        </div>

        {/* Form Giroconto / Prelievo */}
        {showTransfer && accounts.length >= 2 && (
          <form
            onSubmit={handleCreateTransfer}
            className="rounded-lg border border-blue-500/30 bg-blue-50/60 dark:bg-blue-950/20 p-3.5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Trasferimento tra Conti o Prelievo Contanti
              </p>
              <button
                type="button"
                onClick={() => setShowTransfer(false)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <select
                value={trFrom}
                onChange={(e) => setTrFrom(e.target.value)}
                className="sm:col-span-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B0F17] px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    Da: {a.name}
                  </option>
                ))}
              </select>
              <select
                value={trTo}
                onChange={(e) => setTrTo(e.target.value)}
                className="sm:col-span-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B0F17] px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    A: {a.name}
                  </option>
                ))}
              </select>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={trAmount}
                onChange={(e) => setTrAmount(e.target.value)}
                placeholder={`${sym} Importo`}
                className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B0F17] px-2.5 py-2 font-mono text-xs text-slate-900 dark:text-slate-100"
              />
              <input
                type="text"
                value={trNotes}
                onChange={(e) => setTrNotes(e.target.value)}
                placeholder="Causale (es. Prelievo ATM)"
                className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B0F17] px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
              <input
                type="date"
                value={trDate}
                onChange={(e) => setTrDate(e.target.value)}
                className="sm:col-span-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B0F17] px-2 py-2 font-mono text-xs text-slate-900 dark:text-slate-100"
              />
              <button
                type="submit"
                disabled={trFrom === trTo || !trAmount}
                className="sm:col-span-1 rounded-lg bg-blue-600 px-3 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
              >
                Invia
              </button>
            </div>
          </form>
        )}

        {/* Form Nuovo Conto */}
        {showNewAccount && (
          <form
            onSubmit={handleCreateAccount}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] p-3.5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Aggiungi Conto Bancario, Contanti o Risparmio
              </p>
              <button
                type="button"
                onClick={() => setShowNewAccount(false)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <input
                type="text"
                required
                value={accName}
                onChange={(e) => setAccName(e.target.value)}
                placeholder="Nome conto (es. Intesa, Contanti, Revolut)"
                className="sm:col-span-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
              <select
                value={accType}
                onChange={(e) => setAccType(e.target.value as AccountType)}
                className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                {ACCOUNT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {ACCOUNT_TYPE_LABELS[t]}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={accInstitution}
                onChange={(e) => setAccInstitution(e.target.value)}
                placeholder="Banca / Istituto"
                className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
              <input
                type="text"
                maxLength={4}
                value={accIban4}
                onChange={(e) => setAccIban4(e.target.value)}
                placeholder="IBAN ultime 4"
                className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-2.5 py-2 font-mono text-xs text-slate-900 dark:text-slate-100"
              />
              <input
                type="number"
                step="0.01"
                value={accBalance}
                onChange={(e) => setAccBalance(e.target.value)}
                placeholder={`Saldo (${sym})`}
                className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-2.5 py-2 font-mono text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={accNotes}
                onChange={(e) => setAccNotes(e.target.value)}
                placeholder="Note opzionali (es. accredito stipendio, fondo casa)..."
                className="flex-1 min-w-[200px] rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
              />
              <button
                type="submit"
                className="rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-blue-700 cursor-pointer"
              >
                Salva Conto
              </button>
            </div>
          </form>
        )}

        {/* Griglia Conti */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {accounts.map((acc) => {
            const linkedCards = cards.filter((c) => c.linkedAccountId === acc.id);
            const monthOut = accountMonthlySpent[acc.id] || 0;
            const isAdjusting = adjustingAccId === acc.id;

            return (
              <div
                key={acc.id}
                className={`rounded-xl border border-slate-200 dark:border-slate-800 border-l-4 ${ACCENT_RING[acc.color]} bg-slate-50/70 dark:bg-[#0B0F17] p-4 flex flex-col justify-between gap-3`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <AccountIcon type={acc.type} />
                      <div className="min-w-0">
                        <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {acc.name}
                        </h4>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {ACCOUNT_TYPE_LABELS[acc.type]}
                          {acc.institution && acc.institution !== acc.name
                            ? ` · ${acc.institution}`
                            : ''}
                          {acc.ibanLast4 ? ` · ••${acc.ibanLast4}` : ''}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteAccount(acc.id)}
                      aria-label={`Elimina conto ${acc.name}`}
                      className="p-1 text-slate-400 hover:text-red-500 cursor-pointer shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="flex items-baseline justify-between gap-2 pt-1">
                    <span
                      className={`font-mono text-2xl font-bold tabular-nums ${
                        acc.balance < 0
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {formatMoney(acc.balance, currency)}
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      Uscite mese: {formatMoney(monthOut, currency)}
                    </span>
                  </div>

                  {acc.notes && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                      {acc.notes}
                    </p>
                  )}

                  {/* Carte collegate a questo conto */}
                  {linkedCards.length > 0 && (
                    <div className="pt-1.5 border-t border-slate-200/70 dark:border-slate-800 space-y-1">
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                        Carte collegate ({linkedCards.length})
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {linkedCards.map((c) => (
                          <span
                            key={c.id}
                            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                              c.active
                                ? 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-200'
                                : 'border-slate-200/60 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 text-slate-400 line-through'
                            }`}
                          >
                            <CreditCard className="h-3 w-3 text-blue-500" />
                            {c.name}
                            {c.last4 ? ` ••${c.last4}` : ''}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Azioni Saldo Rapide */}
                {isAdjusting ? (
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
                    <div className="flex items-center gap-1">
                      {([
                        ['in', '+ Entrata'],
                        ['out', '- Uscita'],
                        ['set', 'Imposta Saldo'],
                      ] as const).map(([mode, lbl]) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setAdjustSign(mode)}
                          className={`flex-1 rounded-md py-1 text-[11px] font-medium cursor-pointer ${
                            adjustSign === mode
                              ? 'bg-blue-600 text-white'
                              : 'bg-white dark:bg-[#111827] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        step="0.01"
                        value={adjustAmount}
                        onChange={(e) => setAdjustAmount(e.target.value)}
                        placeholder={
                          adjustSign === 'set' ? `Nuovo saldo (${sym})` : `Importo (${sym})`
                        }
                        className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] px-2.5 py-1.5 font-mono text-xs text-slate-900 dark:text-slate-100"
                      />
                      <button
                        type="button"
                        onClick={() => handleApplyAdjustment(acc)}
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 cursor-pointer"
                      >
                        OK
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAdjustingAccId(null);
                          setAdjustAmount('');
                        }}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 px-2 py-1.5 text-xs text-slate-500 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => {
                        setAdjustingAccId(acc.id);
                        setAdjustSign('in');
                        setAdjustAmount('');
                      }}
                      className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      <ArrowUpRight className="h-3.5 w-3.5" />
                      Entrata / Rettifica saldo
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Sezione Carte di Debito & Carte Collegate ai Conti */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Carte di Debito &amp; Carte Collegate ai Conti
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Collega ogni carta al conto di addebito: le spese con carta scalano in automatico il conto collegato
            </p>
          </div>
          <button
            type="button"
            disabled={accounts.length === 0}
            onClick={() => {
              if (!cardAccountId && accounts[0]) setCardAccountId(accounts[0].id);
              setShowNewCard((p) => !p);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 px-3 py-1.5 text-xs font-medium text-white dark:text-slate-900 hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Nuova Carta
          </button>
        </div>

        {/* Form Nuova Carta */}
        {showNewCard && (
          <form
            onSubmit={handleCreateCard}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] p-3.5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Aggiungi Carta di Debito, Credito, Prepagata o Virtuale
              </p>
              <button
                type="button"
                onClick={() => setShowNewCard(false)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <input
                type="text"
                required
                value={cardName}
                onChange={(e) => setCardName(e.target.value)}
                placeholder="Nome carta (es. Bancomat, Visa Debit)"
                className="sm:col-span-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
              <select
                value={cardType}
                onChange={(e) => setCardType(e.target.value as CardType)}
                className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                {CARD_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {CARD_TYPE_LABELS[t]}
                  </option>
                ))}
              </select>
              <select
                value={cardNetwork}
                onChange={(e) => setCardNetwork(e.target.value as CardNetwork)}
                className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                {CARD_NETWORKS.map((net) => (
                  <option key={net} value={net}>
                    {net}
                  </option>
                ))}
              </select>
              <input
                type="text"
                maxLength={4}
                value={cardLast4}
                onChange={(e) => setCardLast4(e.target.value)}
                placeholder="Ultime 4 cifre"
                className="sm:col-span-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-2.5 py-2 font-mono text-xs text-slate-900 dark:text-slate-100"
              />
              <select
                value={cardAccountId}
                onChange={(e) => setCardAccountId(e.target.value)}
                className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    Conto: {a.name}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min="0"
                step="50"
                value={cardLimit}
                onChange={(e) => setCardLimit(e.target.value)}
                placeholder={`Plafond (${sym})`}
                className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-2.5 py-2 font-mono text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                className="rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-blue-700 cursor-pointer"
              >
                Salva Carta
              </button>
            </div>
          </form>
        )}

        {/* Griglia Carte */}
        {cards.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
            Nessuna carta configurata. Aggiungi la tua carta di debito o virtuale collegata al conto.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {cards.map((card) => {
              const linkedAccount = accounts.find((a) => a.id === card.linkedAccountId);
              const spentThisMonth = cardMonthlySpent[card.id] || 0;
              const limitPct = card.monthlyLimit
                ? Math.min(100, Math.round((spentThisMonth / card.monthlyLimit) * 100))
                : 0;

              return (
                <div
                  key={card.id}
                  className={`rounded-xl border p-4 space-y-3 transition-opacity ${
                    card.active
                      ? 'border-slate-200 dark:border-slate-800 bg-gradient-to-br from-slate-900 to-slate-800 text-white'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900/70 text-slate-500 opacity-75'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-blue-300">
                        {CARD_TYPE_LABELS[card.cardType]} · {card.network}
                      </span>
                      <h4 className="text-sm font-semibold truncate mt-0.5">{card.name}</h4>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onUpdateCard(card.id, { active: !card.active })}
                        title={card.active ? 'Sospendi carta' : 'Riattiva carta'}
                        className="rounded-md p-1.5 text-slate-300 hover:bg-white/10 cursor-pointer"
                      >
                        <Power className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteCard(card.id)}
                        aria-label={`Elimina carta ${card.name}`}
                        className="rounded-md p-1.5 text-slate-300 hover:text-red-400 hover:bg-white/10 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between font-mono text-sm tracking-widest">
                    <span>•••• •••• •••• {card.last4 || '0000'}</span>
                    {!card.active && (
                      <span className="text-[10px] font-sans uppercase tracking-normal rounded bg-red-500/20 px-1.5 py-0.5 text-red-300">
                        Sospesa
                      </span>
                    )}
                  </div>

                  {/* Conto Collegato (modificabile al volo) */}
                  <div className="flex items-center justify-between gap-2 text-xs pt-2 border-t border-white/10">
                    <span className="inline-flex items-center gap-1 text-slate-300 shrink-0">
                      <Link2 className="h-3.5 w-3.5 text-emerald-400" />
                      Conto:
                    </span>
                    <select
                      value={card.linkedAccountId}
                      onChange={(e) =>
                        onUpdateCard(card.id, { linkedAccountId: e.target.value })
                      }
                      aria-label={`Conto collegato a ${card.name}`}
                      className="max-w-[180px] truncate rounded bg-white/10 px-2 py-1 text-[11px] text-white focus:outline-none"
                    >
                      {accounts.map((a) => (
                        <option key={a.id} value={a.id} className="text-slate-900">
                          {a.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Spesa Mensile vs Plafond + Saldo Conto Collegato */}
                  <div className="space-y-1.5 text-[11px]">
                    <div className="flex items-center justify-between text-slate-300 tabular-nums">
                      <span>Speso mese: {formatMoney(spentThisMonth, currency)}</span>
                      {card.monthlyLimit ? (
                        <span>Plafond {formatMoney(card.monthlyLimit, currency, 0)}</span>
                      ) : linkedAccount ? (
                        <span>Saldo conto: {formatMoney(linkedAccount.balance, currency)}</span>
                      ) : null}
                    </div>
                    {card.monthlyLimit && (
                      <div className="h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
                        <div
                          className={`h-full transition-all ${
                            limitPct >= 95
                              ? 'bg-red-400'
                              : limitPct >= 75
                              ? 'bg-amber-400'
                              : 'bg-emerald-400'
                          }`}
                          style={{ width: `${limitPct}%` }}
                        />
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Storico Giroconti & Prelievi */}
      {transfers.length > 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-2.5">
            <ArrowLeftRight className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Ultimi Giroconti &amp; Prelievi Contanti
            </h3>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {[...transfers]
              .sort((a, b) => b.date.localeCompare(a.date))
              .slice(0, 8)
              .map((tr) => (
                <div
                  key={tr.id}
                  className="py-2.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900 dark:text-slate-100 truncate">
                      {getAccountName(tr.fromAccountId)} → {getAccountName(tr.toAccountId)}
                    </p>
                    <p className="text-slate-500 dark:text-slate-400">
                      {formatShortDateIT(tr.date)}
                      {tr.notes ? ` · ${tr.notes}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono font-semibold tabular-nums text-blue-600 dark:text-blue-400">
                      {formatMoney(tr.amount, currency)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteTransfer(tr.id)}
                      aria-label="Annulla trasferimento"
                      title="Annulla e ripristina saldi"
                      className="p-1 text-slate-400 hover:text-red-500 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
};
