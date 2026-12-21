import { useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { Icon } from '../Icon';
import { operationalAlertMessageLabel } from '../../lib/ownerLabels';
import '../../styles/owner/operational-evidence.css';

export function EvidenceText({ label, children, prose = false }: { label: string; children: string; prose?: boolean }) {
  // React text only: report content is not HTML, a URL, or an instruction.
  if (prose) return <div className="owner-evidence-prose" dir="auto" role="region" aria-label={label} data-diagnostic>{children}</div>;
  return (
    <pre className="fb-console owner-evidence-text" dir="auto" tabIndex={0} role="region" aria-label={label} data-diagnostic>
      {children}
    </pre>
  );
}

export function EvidenceDisclosure({ label, context, children }: {
  label: string;
  context: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <details className="owner-evidence-disclosure" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary aria-label={`${label}، ${context}`}>
        <span>{label}</span>
        <Icon icon={ChevronDown} size={16} className="owner-evidence-chevron" aria-hidden />
      </summary>
      {open && <div className="owner-evidence-body">{children}</div>}
    </details>
  );
}

export function OperationalAlertEvidence({ alert, showSummary = false }: {
  alert: { title: string; severity: string; category: string; message: string; createdAt: string; metadata?: unknown };
  showSummary?: boolean;
}) {
  const localizedMessage = operationalAlertMessageLabel(alert.title, alert.message);
  return (
    <>
      {showSummary && localizedMessage !== alert.message && <p className="ulara-break">{localizedMessage}</p>}
      <EvidenceText label="رسالة التنبيه الأصلية" prose>{alert.message}</EvidenceText>
      <EvidenceText label="السجلّ الأصلي للتنبيه">
        {JSON.stringify({
          title: alert.title,
          severity: alert.severity,
          category: alert.category,
          createdAt: alert.createdAt,
          metadata: alert.metadata,
        }, null, 2)}
      </EvidenceText>
    </>
  );
}
