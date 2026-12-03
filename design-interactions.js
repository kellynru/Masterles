'use strict';

const motionPreference=matchMedia('(prefers-reduced-motion: reduce)');

function automate({region,controls,canMove,advance,move,interval,autoplay=false}){
  let visible=false, requested=autoplay, timer=0;
  const hoveredAreas=new Set();
  const toggle=document.createElement('button');
  toggle.type='button';
  toggle.className='motion-toggle';
  if(autoplay){
    controls.classList.add('autoplay-controls');
    controls.append(toggle);
  }
  const schedule=()=>{
    clearTimeout(timer);
    const available=!motionPreference.matches&&canMove();
    toggle.hidden=!available;
    toggle.textContent=requested?'Ⅱ':'▶';
    toggle.setAttribute('aria-label',requested?'Приостановить автопрокрутку':'Запустить автопрокрутку');
    toggle.title=toggle.getAttribute('aria-label');
    if(available&&requested&&visible&&!hoveredAreas.size&&!document.hidden)timer=setTimeout(()=>{
      advance();
      schedule();
    },interval);
  };
  const pause=()=>{requested=false;schedule();};
  toggle.addEventListener('click',()=>{requested=!requested;schedule();});
  for(const area of new Set([region,controls])){
    area.addEventListener('pointerenter',event=>{if(event.pointerType==='mouse'){hoveredAreas.add(area);schedule();}});
    area.addEventListener('pointerleave',event=>{if(event.pointerType==='mouse'){hoveredAreas.delete(area);schedule();}});
    area.addEventListener('focusin',event=>{if(event.target!==toggle)pause();});
    area.addEventListener('pointerdown',event=>{if(event.target!==toggle&&event.pointerType!=='mouse')pause();},{passive:true});
  }
  for(const button of controls.querySelectorAll('[data-step],[data-hero-step]')){
    button.addEventListener('click',()=>{
      pause();
      move(Number(button.dataset.step||button.dataset.heroStep));
    });
  }
  const observation=new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting&&entry.intersectionRatio>=.3;
    schedule();
  },{threshold:.3});
  observation.observe(region);
  new ResizeObserver(schedule).observe(region);
  document.addEventListener('visibilitychange',schedule);
  motionPreference.addEventListener('change',schedule);
  schedule();
  return pause;
}

const hero=document.querySelector('.architecture-hero');
const heroControls=hero.querySelector('.hero-controls');
const heroPhotos=[...hero.querySelectorAll('[data-hero-image]')];
const heroCount=document.getElementById('hero-slide-count');
let heroIndex=0, heroRequest=0;
function moveHero(direction){
  const next=(heroIndex+direction+heroPhotos.length)%heroPhotos.length;
  const request=++heroRequest;
  heroPhotos[next].decode().then(()=>{
    if(request!==heroRequest)return;
    heroPhotos[heroIndex].classList.remove('is-current');
    heroIndex=next;
    heroPhotos[heroIndex].classList.add('is-current');
    heroCount.textContent=(heroIndex+1)+' / '+heroPhotos.length;
  }).catch(()=>{});
}
heroControls.hidden=false;
automate({region:hero,controls:heroControls,canMove:()=>heroPhotos.length>1,advance:()=>moveHero(1),move:moveHero,interval:8000});

const revealSections='.home-first #tasks,.home-first .popular,.home-first .store-feature,.hero-services,.home-stream > *';
const revealCards='.task-grid > a,.service-split > section,.work-steps > li,.service-grid > section,.trust-facts li,.faq-list > details';
const revealHeadings='#home :is(h1,h2,h3):not(.sr h2)';
const revealCopy='#home :is(.hero-message,.support-copy,.osmo-message,.sauna-message,.service-grid) p';
const revealItems=document.querySelectorAll([revealSections,revealCards,revealHeadings,revealCopy].join(','));
const activeReveals=new Set();
motionPreference.addEventListener('change',()=>{
  if(motionPreference.matches)for(const animation of activeReveals)animation.cancel();
});
const revealObserver=new IntersectionObserver((entries,observer)=>{
  for(const entry of entries){
    if(!entry.isIntersecting)continue;
    observer.unobserve(entry.target);
    if(motionPreference.matches||entry.target.contains(document.activeElement))continue;
    const target=entry.target;
    const heading=target.matches(revealHeadings);
    const copy=target.matches(revealCopy);
    const card=target.matches(revealCards);
    const distance=heading?20:copy?12:card?14:22;
    const delay=heading?40:copy?80:0;
    const animation=target.animate(
      [{opacity:heading||copy ? .35 : .72,transform:'translateY('+distance+'px)'},{opacity:1,transform:'translateY(0)'}],
      {duration:heading||copy?460:380,delay,fill:'backwards',easing:'cubic-bezier(.2,.72,.28,1)'}
    );
    activeReveals.add(animation);
    animation.finished.catch(()=>{}).finally(()=>activeReveals.delete(animation));
    entry.target.addEventListener('focusin',()=>animation.cancel(),{once:true,signal:AbortSignal.timeout(560)});
  }
},{threshold:.08});
for(const item of revealItems){
  if(item.closest('.hero-message')||item.getBoundingClientRect().top>=innerHeight-20)revealObserver.observe(item);
}


for(const carousel of document.querySelectorAll('[data-carousel]')){
  const track=carousel.querySelector('.rail-track');
  const controls=carousel.dataset.controls?document.getElementById(carousel.dataset.controls):carousel.querySelector('.rail-controls');
  const [back,next]=controls.querySelectorAll('button');
  const update=()=>{
    const max=track.scrollWidth-track.clientWidth;
    controls.hidden=max<3;
    back.disabled=track.scrollLeft<3;
    next.disabled=track.scrollLeft>=max-3;
    track.classList.toggle('has-scroll-start',!back.disabled);
    track.classList.toggle('has-scroll-end',!next.disabled);
  };
  const move=direction=>{
    const first=track.firstElementChild;
    if(!first)return;
    const gap=parseFloat(getComputedStyle(track).columnGap)||0;
    const step=first.getBoundingClientRect().width+gap;
    track.scrollBy({left:step*direction,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  };
  let direction=1;
  const pause=automate({region:carousel,controls,canMove:()=>track.scrollWidth-track.clientWidth>=3,
    advance:()=>{
      if(track.scrollLeft>=track.scrollWidth-track.clientWidth-3)direction=-1;
      else if(track.scrollLeft<=3)direction=1;
      move(direction);
    },move,interval:5300,autoplay:carousel.hasAttribute('data-autoplay')});
  track.addEventListener('keydown',event=>{
    if(event.target!==track||!['ArrowLeft','ArrowRight'].includes(event.key))return;
    event.preventDefault();
    pause();
    move(event.key==='ArrowLeft'?-1:1);
  });
  track.addEventListener('scroll',update,{passive:true});
  new ResizeObserver(update).observe(track);
  update();
}

const worksPreview=document.getElementById('works-preview');
const workShots=[...document.querySelectorAll('[data-work]')];
const workPhoto=document.getElementById('works-preview-photo');
const worksCount=document.getElementById('works-count');
let workIndex=0;
function displayWork(index){
  workIndex=(index+workShots.length)%workShots.length;
  const thumbnail=workShots[workIndex].querySelector('img');
  workPhoto.src=thumbnail.currentSrc||thumbnail.src;
  workPhoto.alt=thumbnail.alt;
  worksCount.textContent=(workIndex+1)+' / '+workShots.length;
}
for(const [index,shot] of workShots.entries()){
  shot.addEventListener('click',()=>{
    displayWork(index);
    worksPreview.showModal();
  });
}
for(const button of worksPreview.querySelectorAll('[data-work-step]')){
  button.addEventListener('click',()=>displayWork(workIndex+Number(button.dataset.workStep)));
}
worksPreview.addEventListener('keydown',event=>{
  if(!['ArrowLeft','ArrowRight'].includes(event.key))return;
  event.preventDefault();
  displayWork(workIndex+(event.key==='ArrowLeft'?-1:1));
});

// Move the photograph and the copy at different speeds inside each clipped panel.
const parallaxPreference=matchMedia('(min-width: 761px) and (prefers-reduced-motion: no-preference)');
const parallaxTargets=[...document.querySelectorAll('[data-parallax]')];
const parallaxVisible=new Set();
let parallaxFrame=0;
function renderParallax(){
  parallaxFrame=0;
  if(!parallaxPreference.matches)return;
  for(const panel of parallaxVisible){
    const bounds=panel.getBoundingClientRect();
    const relative=(innerHeight/2-bounds.top-bounds.height/2)/innerHeight;
    const imageLimit=Math.min(44,bounds.height*.1);
    const imageOffset=Math.max(-imageLimit,Math.min(imageLimit,relative*88));
    const textOffset=Math.max(-14,Math.min(14,relative*-28));
    panel.style.setProperty('--parallax-offset',imageOffset.toFixed(2)+'px');
    panel.style.setProperty('--parallax-text-offset',textOffset.toFixed(2)+'px');
  }
}
function queueParallax(){
  if(parallaxPreference.matches&&parallaxVisible.size&&!parallaxFrame)parallaxFrame=requestAnimationFrame(renderParallax);
}
const parallaxObserver=new IntersectionObserver(entries=>{
  for(const entry of entries){
    if(entry.isIntersecting)parallaxVisible.add(entry.target);
    else parallaxVisible.delete(entry.target);
  }
  queueParallax();
});
function configureParallax(){
  parallaxObserver.disconnect();
  parallaxVisible.clear();
  cancelAnimationFrame(parallaxFrame);
  parallaxFrame=0;
  for(const panel of parallaxTargets){
    panel.classList.toggle('parallax-active',parallaxPreference.matches);
    if(parallaxPreference.matches)parallaxObserver.observe(panel);
    else {
      panel.style.removeProperty('--parallax-offset');
      panel.style.removeProperty('--parallax-text-offset');
    }
  }
}
addEventListener('scroll',queueParallax,{passive:true});
addEventListener('resize',queueParallax,{passive:true});
parallaxPreference.addEventListener('change',configureParallax);
configureParallax();

// Connect the original review widget only when the visitor asks to see it.
const reviewsButton=document.getElementById('reviews-load');
const reviewsEmbed=document.getElementById('reviews-embed');
reviewsButton.addEventListener('click',()=>{
  const shouldShow=reviewsEmbed.hidden;
  if(shouldShow&&!reviewsEmbed.firstChild){
    const frame=document.createElement('iframe');
    frame.title='Отзывы о «Мастер Лес» на Яндекс Картах';
    frame.src='https://yandex.ru/maps-reviews-widget/1029138912?comments';
    frame.loading='lazy';
    reviewsEmbed.append(frame);
  }
  reviewsEmbed.hidden=!shouldShow;
  reviewsButton.setAttribute('aria-expanded',String(shouldShow));
  reviewsButton.textContent=shouldShow?'Скрыть отзывы':'Показать отзывы здесь';
});

// On small screens the shortcut links live in the catalog drawer.
const catalogPopover = document.getElementById('catalog-popover');
catalogPopover.addEventListener('beforetoggle', event => {
  if (event.newState !== 'open') return;
  const links = [...document.querySelectorAll('.shortcuts a:not([hidden])')];
  catalogPopover.querySelector('.popover-shortcuts').replaceChildren(...links.map(link => {
    const shortcut = document.createElement('a');
    shortcut.href = link.getAttribute('href');
    shortcut.textContent = link.textContent.trim();
    return shortcut;
  }));
});
catalogPopover.querySelector('.popover-shortcuts').addEventListener('click', event => {
  if (event.target.closest('a')) catalogPopover.hidePopover();
});

const companyPopover = document.getElementById('company-popover');
const companyTrigger = document.querySelector('.compact-info-button');
function placeCompanyPopover() {
  const button = companyTrigger.getBoundingClientRect();
  companyPopover.style.setProperty('--company-top', (button.bottom + 8) + 'px');
  const viewportWidth = document.documentElement.clientWidth;
  const right = Math.max(12, viewportWidth - button.right);
  companyPopover.style.setProperty('--company-right', right + 'px');
  companyPopover.style.setProperty('--company-max-width', (viewportWidth - right - 12) + 'px');
}
companyPopover.addEventListener('beforetoggle', event => {
  if (event.newState === 'open') placeCompanyPopover();
});
companyPopover.addEventListener('click', event => {
  if (event.target.closest('a')) companyPopover.hidePopover();
});
addEventListener('resize', () => {
  if (companyPopover.matches(':popover-open')) placeCompanyPopover();
});
