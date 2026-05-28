// ============================================================
// CosmosBackground — 3D 星际轨道装饰背景
// ============================================================

export default function CosmosBackground() {
  return (
    <div className="cosmos">
      <div className="cosmos__scene">
        <div className="cosmos__orbit cosmos__orbit--1"><div className="cosmos__particle" /></div>
        <div className="cosmos__orbit cosmos__orbit--2"><div className="cosmos__particle" /></div>
        <div className="cosmos__orbit cosmos__orbit--3"><div className="cosmos__particle" /></div>
        <div className="cosmos__orbit cosmos__orbit--4"><div className="cosmos__particle" /></div>
        <div className="cosmos__core"><div className="cosmos__core-inner" /></div>
      </div>
      <div className="cosmos__star cosmos__star--1" />
      <div className="cosmos__star cosmos__star--2" />
      <div className="cosmos__star cosmos__star--3" />
      <div className="cosmos__star cosmos__star--4" />
      <div className="cosmos__star cosmos__star--5" />
      <div className="cosmos__star cosmos__star--6" />
      <div className="cosmos__star cosmos__star--7" />
      <div className="cosmos__star cosmos__star--8" />
      <div className="cosmos__star cosmos__star--9" />
      <div className="cosmos__star cosmos__star--10" />
    </div>
  );
}
