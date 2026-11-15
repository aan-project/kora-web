// The PAGES of the Marketing workspace (rule DK-01): `#/marketing/segment/new`, `#/marketing/segment/<id>` (the audience builder, a stepper page, DK-02),
// `#/marketing/brief/new`, `#/marketing/brief/<id>` (the engagement brief: the form, or the read-only page of a brief that cannot be edited) and `#/marketing/request/<id>` (the engagement request, a detail page). The state and the handlers are the MarketingProvider's; an address reached by a link or a refresh opens its form here.
import { useEffect } from 'react';
import { AudFormPage } from './AudFormPage';
import { BriefDetailPage } from './BriefDetailPage';
import { BriefFormPage } from './BriefFormPage';
import { ReqPage } from './ReqPage';
import { useMarketingOptional } from './MarketingProvider';

export function SegmentFormRoute({ id }: { id: string }) {
  const f = useMarketingOptional()?.forms;
  useEffect(() => { f?.ensureAud(id); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps -- once per address; later renders must not re-create the form
  return f?.aud ? <AudFormPage {...f.aud} /> : null;
}
export function BriefFormRoute({ id }: { id: string }) {
  const f = useMarketingOptional()?.forms;
  useEffect(() => { f?.ensureBrief(id); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps -- once per address
  return f?.brf ? <BriefFormPage {...f.brf} /> : f?.brfView ? <BriefDetailPage {...f.brfView} /> : null;   // the form of a brief that can be edited, else its read-only page
}
export function RequestPageRoute({ id }: { id: string }) {
  const f = useMarketingOptional()?.forms;
  useEffect(() => { f?.ensureReq(id); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps -- once per address
  return f?.req ? <ReqPage {...f.req} /> : null;
}
