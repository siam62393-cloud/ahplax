-- AhplaX: separate token supply mechanics into emission, unlock, and mint/burn.
-- Seed rows are provisional research hints. No row is verified by this migration.
create table if not exists public.project_supply_classifications (
 id uuid primary key default gen_random_uuid(),
 project_id uuid not null references public.projects(id) on delete cascade,
 classification_type text not null check (classification_type in ('emission','unlock','mint_burn')),
 classification_status text not null default 'pending_review' check (classification_status in ('pending_review','confirmed','not_applicable','unknown','rejected')),
 provisional_summary text not null,
 review_note text not null,
 evidence_source_id uuid null references public.evidence_sources(id) on delete restrict,
 evidence_locator text null,
 evidence_passage text null,
 reference_url text null,
 checked_at timestamptz null,
 review_due_at timestamptz null,
 reviewed_by uuid null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(project_id,classification_type),
 check ((classification_status <> 'confirmed') or (evidence_source_id is not null and evidence_locator is not null and evidence_passage is not null and checked_at is not null and reviewed_by is not null and review_due_at is not null))
);
comment on table public.project_supply_classifications is 'Evidence-gated classifications for token emission, scheduled unlocks, and mint/burn activity. Seed rows are provisional and pending independent review.';
comment on column public.project_supply_classifications.provisional_summary is 'Research hint only; not a verified fact or public claim.';
alter table public.project_supply_classifications enable row level security;
revoke all on public.project_supply_classifications from anon, authenticated;
grant all on public.project_supply_classifications to service_role;

insert into public.project_supply_classifications (project_id,classification_type,classification_status,provisional_summary,review_note)
select p.id,v.category,'pending_review',v.summary,
 'Provisional classification only. Requires source-specific evidence passage, on-chain or official-document cross-check, and independent reviewer approval before confirmation.'
from (values
('BTC','emission','Protocol mining subsidy; scheduled halving reduces issuance.'),
('BTC','unlock','No conventional team/investor vesting schedule established in current AhplaX evidence.'),
('BTC','mint_burn','No issuer-style mint/burn schedule established; protocol issuance is classified under Emission.'),
('ETH','emission','Validator issuance; dynamic protocol issuance.'),
('ETH','unlock','No specific vesting event schedule established in current AhplaX evidence.'),
('ETH','mint_burn','Base-fee burn is a protocol supply-reduction mechanism; keep separate from issuance.'),
('USDT','emission','Do not treat stablecoin minting as mining/staking emission.'),
('USDT','unlock','No scheduled vesting unlock established; issuance/redemption belongs in Mint-Burn.'),
('USDT','mint_burn','Issuer mint and redemption/burn activity; verify by chain and issuer disclosures.'),
('USDC','emission','Do not treat stablecoin minting as protocol reward emission.'),
('USDC','unlock','No scheduled vesting unlock established; issuance/redemption belongs in Mint-Burn.'),
('USDC','mint_burn','Issuer mint and redemption/burn activity; verify by chain and issuer disclosures.'),
('BNB','emission','No recurring emission schedule confirmed by the currently stored evidence.'),
('BNB','unlock','No project vesting event schedule established in current AhplaX evidence.'),
('BNB','mint_burn','Periodic BNB burn mechanisms; verify each burn against official records.'),
('XRP','emission','No recurring mining/staking emission schedule established.'),
('XRP','unlock','Escrow releases are candidate Unlock events; distinguish scheduled release from actual release/transfer.'),
('XRP','mint_burn','No generic recurring mint/burn schedule established; assess protocol-specific supply events separately.'),
('SOL','emission','Staking-related protocol issuance; confirm current inflation parameters.'),
('SOL','unlock','Historical allocations/vesting may exist; upcoming event dates and amounts need direct source/contract checks.'),
('SOL','mint_burn','Fee burn or other supply changes require separate protocol evidence.'),
('FIGR_HELOC','emission','Asset identity requires review; do not assume FIGR_HELOC is a fungible token.'),
('FIGR_HELOC','unlock','Do not create token unlock records until asset/token identity is established.'),
('FIGR_HELOC','mint_burn','Do not classify as token mint/burn until asset/token identity is established.'),
('TRX','emission','Block/voting rewards create ongoing protocol issuance; verify current schedule.'),
('TRX','unlock','No specific vesting event schedule established in current AhplaX evidence.'),
('TRX','mint_burn','Network fee burns are separate from reward issuance; verify actual burn data.'),
('AVAX','emission','Staking rewards are protocol issuance; verify current reward parameters.'),
('AVAX','unlock','Allocation vesting events require specific schedule/contract evidence.'),
('AVAX','mint_burn','Transaction-fee burns are separate from staking issuance; verify on-chain.'),
('DOGE','emission','Mining block rewards create ongoing issuance; not a vesting unlock.'),
('DOGE','unlock','No conventional vesting unlock schedule established; mining rewards are Emission.'),
('DOGE','mint_burn','No protocol burn schedule established in current AhplaX evidence.'),
('LEO','emission','No recurring protocol emission schedule established.'),
('LEO','unlock','No specific vesting event schedule established in current AhplaX evidence.'),
('LEO','mint_burn','Issuer buyback/burn program is a candidate supply-reduction mechanism; verify burn transactions and official reports.'),
('XMR','emission','Mining rewards including tail emission; classify as Emission, not Unlock.'),
('XMR','unlock','No conventional vesting unlock schedule established in current AhplaX evidence.'),
('XMR','mint_burn','No separate recurring mint/burn program established; protocol mining issuance is Emission.'),
('DOT','emission','Protocol inflation/staking issuance; verify current governance parameters.'),
('DOT','unlock','Allocation vesting must be distinguished from ongoing protocol issuance.'),
('DOT','mint_burn','Any treasury burn or supply adjustment requires specific governance/on-chain evidence.'),
('POL','emission','Staking rewards may create protocol issuance; verify current POL parameters.'),
('POL','unlock','Migration from MATIC and any vesting release must not be conflated; event evidence required.'),
('POL','mint_burn','Fee burn or other supply changes require current protocol evidence.'),
('LINK','emission','No recurring protocol emission established; initial supply/distribution differs from emission.'),
('LINK','unlock','Token allocations or scheduled releases require official vesting/contract evidence.'),
('LINK','mint_burn','No recurring protocol mint/burn mechanism established in current AhplaX evidence.'),
('XLM','emission','No recurring mining reward emission established; verify current issuance rules.'),
('XLM','unlock','Foundation distribution schedules, if any, require current official disclosure and wallet checks.'),
('XLM','mint_burn','Protocol fee treatment and supply changes require separate current evidence.'),
('USDS','emission','Do not classify stablecoin issuance as mining/staking emission.'),
('USDS','unlock','No scheduled vesting unlock established; issuance/redemption belongs in Mint-Burn.'),
('USDS','mint_burn','Protocol mint and burn/redemption activity; verify mechanism and chain-specific contracts.'),
('USDE','emission','Do not classify synthetic-dollar minting as protocol reward emission.'),
('USDE','unlock','No scheduled vesting unlock established; distinguish USDe mint/redeem from ENA vesting.'),
('USDE','mint_burn','Mint/redeem activity is a candidate Mint-Burn mechanism; verify current protocol contracts.'),
('DAI','emission','Do not classify stablecoin minting as mining/staking emission.'),
('DAI','unlock','No scheduled vesting unlock established; distinguish DAI mint/burn from governance token vesting.'),
('DAI','mint_burn','Collateralized stablecoin mint and burn/redemption activity; verify current protocol mechanism.')
) as v(ticker,category,summary)
join public.projects p on p.ticker=v.ticker
on conflict (project_id,classification_type) do nothing;
