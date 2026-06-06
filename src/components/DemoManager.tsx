import { useEffect, useMemo, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Video, X, Eye, Plus, Trash2, Loader2 } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

/* ===== inline utils/iframe.ts as requested ===== */
function extractIframe(html: string) {
  const m = html.match(/<iframe[\s\S]*?<\/iframe>/i);
  return m?.[0] ?? '';
}
function normalizeIframe(iframeHtml: string) {
  const cleaned = iframeHtml
    .replace(/<script[\s\S]*?<\/script>/gi, '')               // remove any scripts
    .replace(/\s*(style|width|height)="[^"]*"/gi, '');        // strip inline sizes
  let tag = cleaned;
  if (!/allowfullscreen/i.test(tag)) tag = tag.replace('<iframe', '<iframe allowfullscreen');
  tag = tag.replace(/<iframe/i, '<iframe frameborder="0"');
  return `
<div style="position:relative;padding-bottom:56.25%;height:0;overflow:hidden;max-width:100%;">
  ${tag.replace('<iframe', '<iframe style="position:absolute;top:0;left:0;width:100%;height:100%;"')}
</div>`.trim();
}
const isIframe = (html: string) => /<iframe[\s\S]*?<\/iframe>/i.test(html.trim());
/* =============================================== */

type DemoRow = {
  id: string;
  title: string;
  embed_code: string;   // normalized responsive iframe
  is_active: boolean;
  created_at: string;
};

export default function DemoManager() {
  const { toast } = useToast();
  const { user } = useAuth();
  const signedIn = !!user;                 // same spirit as your course creator (client-side)
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<DemoRow[]>([]);
  const [title, setTitle] = useState('');
  const [raw, setRaw] = useState('');      // user input
  const [preview, setPreview] = useState<DemoRow | null>(null);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from<any>('demo_videos')            // bypass TS type gen complaints
      .select('*')
      .order('created_at', { ascending: false });
    setLoading(false);
    if (error) {
      console.error(error);
      toast({ title: 'Failed to load demo videos', variant: 'destructive' });
      return;
    }
    setRows((data || []) as DemoRow[]);
  };

  useEffect(() => { void load(); }, []);

  const add = async () => {
    if (!signedIn) {
      toast({ title: 'Please sign in first', variant: 'destructive' });
      return;
    }
    if (!title.trim()) {
      toast({ title: 'Title required', variant: 'destructive' });
      return;
    }
    const iframe = extractIframe(raw);
    if (!iframe || !isIframe(iframe)) {
      toast({ title: 'Paste a valid iframe embed', description: 'ScreenPal provides an <iframe>…</iframe>', variant: 'destructive' });
      return;
    }
    const embed_code = normalizeIframe(iframe);

    setSaving(true);
    const { error } = await supabase
      .from<any>('demo_videos')
      .insert({ title: title.trim(), embed_code, is_active: true });  // simple insert like courses
    setSaving(false);

    if (error) {
      console.error(error);
      toast({ title: error.message || 'Insert failed', variant: 'destructive' });
      return;
    }
    setTitle(''); setRaw('');
    toast({ title: 'Demo video added!' });
    void load();
  };

  const del = async (id: string) => {
    if (!signedIn) {
      toast({ title: 'Please sign in first', variant: 'destructive' });
      return;
    }
    const { error } = await supabase.from<any>('demo_videos').delete().eq('id', id);
    if (error) {
      console.error(error);
      toast({ title: error.message || 'Delete failed', variant: 'destructive' });
      return;
    }
    toast({ title: 'Deleted' });
    setRows(rows.filter(r => r.id !== id));
  };

  const makeActive = async (id: string) => {
    if (!signedIn) {
      toast({ title: 'Please sign in first', variant: 'destructive' });
      return;
    }
    const { error } = await supabase.rpc('set_active_demo', { p_id: id });
    if (error) {
      console.error(error);
      toast({ title: error.message || 'Could not activate', variant: 'destructive' });
      return;
    }
    toast({ title: 'Activated for homepage' });
    void load();
  };

  return (
    <div className="space-y-6">
      {/* Add */}
      <Card className="border-0 shadow-lg rounded-2xl">
        <CardHeader>
          <CardTitle className="text-xl font-bold">Add Demo Video</CardTitle>
          <CardDescription>Paste your ScreenPal iframe. This will show on the homepage.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {!signedIn && (
            <div className="text-sm rounded-lg border p-3 bg-yellow-50 text-yellow-800">
              You are not signed in. Please sign in to add or delete.
            </div>
          )}
          <div className="grid gap-3">
            <label className="text-sm font-medium">Title</label>
            <Input value={title} onChange={e => setTitle(e.target.value)} placeholder="Intro to Tech Bridge Academy" />
          </div>
          <div className="grid gap-3">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium">Iframe Embed</label>
              {raw && isIframe(extractIframe(raw)) && (
                <Button size="sm" variant="outline"
                  onClick={() =>
                    setPreview({
                      id: 'preview',
                      title: title || 'Preview',
                      embed_code: normalizeIframe(extractIframe(raw)),
                      is_active: true, created_at: new Date().toISOString()
                    })
                  }>
                  <Eye className="w-4 h-4 mr-2" /> Preview
                </Button>
              )}
            </div>
            <Textarea
              value={raw}
              onChange={e => setRaw(e.target.value)}
              rows={6}
              placeholder='<iframe src="https://go.screenpal.com/player/XXXXX?width=100%&height=100%&ff=1&title=0" allowfullscreen="true"></iframe>'
            />
          </div>
          <Button onClick={add} disabled={!signedIn || saving} className="bg-[#191970] hover:bg-[#2a2a7a]">
            {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Plus className="w-4 h-4 mr-2" />}
            Add Demo Video
          </Button>
        </CardContent>
      </Card>

      {/* List */}
      <Card className="border-0 shadow-lg rounded-2xl">
        <CardHeader>
          <CardTitle className="text-lg font-bold">Demo Videos</CardTitle>
          <CardDescription>Shown on the homepage (the latest active one).</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="w-4 h-4 animate-spin" /> Loading…
            </div>
          ) : rows.length === 0 ? (
            <div className="text-center py-8">
              <Video className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-500">No demo videos yet.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {rows.map(r => (
                <div key={r.id} className="flex items-center justify-between rounded-xl border p-3">
                  <div className="min-w-0">
                    <div className="font-medium">{r.title}</div>
                    <div className="text-xs text-muted-foreground flex items-center gap-2">
                      <span>Added {new Date(r.created_at).toLocaleString()}</span>
                      {r.is_active && <span className="px-2 py-0.5 rounded bg-green-100 text-green-700">active</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button size="sm" variant="outline" onClick={() => setPreview(r)}>
                      <Eye className="w-4 h-4 mr-1" /> Preview
                    </Button>
                    {!r.is_active && (
                      <Button size="sm" variant="outline" onClick={() => makeActive(r.id)}>
                        Make Active
                      </Button>
                    )}
                    <Button size="sm" variant="outline" className="text-red-600 border-red-200 hover:bg-red-50"
                      onClick={() => del(r.id)}>
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Preview Modal */}
      {preview && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/75 p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-4xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <div className="font-bold text-lg">{preview.title}</div>
              <Button variant="outline" onClick={() => setPreview(null)}><X className="w-4 h-4" /></Button>
            </div>
            <div className="w-full" dangerouslySetInnerHTML={{ __html: preview.embed_code }} />
          </div>
        </div>
      )}
    </div>
  );
}
