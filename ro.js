// --- 遊戲常數與全域變數 ---
const SCENE_WIDTH = 200;
const SCENE_HEIGHT = 200;

let scene, camera, renderer, raycaster, mouse;
let clock, deltaTime;
let groundPlane;

// 實體管理
let entities = []; // 除了玩家以外的所有實體
let projectiles = []; 
let floatingTexts = []; 
let player;
let clickMarker;

// 地圖資料
const MAPS = {
    'prontera': {
        name: '普隆德拉',
        spawn: { x: 0, z: 0 },
        entities: [
            { type: 'npc', name: '普隆德拉 導遊', x: -10, z: -10, dialogueKey: 'guide_intro' },
            { type: 'dummy', name: '木頭人', x: 15, z: -10 }
        ]
    },
    'battleground': {
        name: '戰鬥訓練場',
        spawn: { x: 0, z: -40 },
        entities: [
            // 傳送陣
            { type: 'portal', name: '回城傳送陣', x: 0, z: -50, targetMap: 'prontera' },
            // 怪物群
            { type: 'dummy', name: '木樁 A', x: -20, z: 0 },
            { type: 'dummy', name: '木樁 B', x: 20, z: 0 },
            { type: 'dummy', name: '木樁 C', x: -10, z: 20 },
            { type: 'dummy', name: '木樁 D', x: 10, z: 20 },
            { type: 'dummy', name: 'BOSS 木樁', x: 0, z: 30 }
        ]
    }
};
let currentMapId = 'prontera';

const JOBS = {
    knight: { name: '騎士', sprite: 'player_knight', range: 4, speed: 15 },
    archer: { name: '弓箭手', sprite: 'player_archer', range: 20, speed: 16 },
    wizard: { name: '巫師', sprite: 'player_wizard', range: 4, speed: 14 }
};

const SKILLS = {
    knight: {
        '1': { id: 'k1', name: '狂擊', range: 4, damage: 3.0, type: 'melee', effect: 'bash' },
        '2': { id: 'k2', name: '長矛投擲', range: 20, damage: 2.5, type: 'projectile', projType: 'spear' }
    },
    archer: {
        '1': { id: 'a1', name: '二連矢', range: 20, damage: 0.9, type: 'multi_proj', count: 2, projType: 'arrow' },
        '2': { id: 'a2', name: '箭雨', range: 18, damage: 2.5, type: 'arrow_shower', projType: 'arrow', aoeRange: 6 } 
    },
    wizard: {
        '1': { id: 'w1', name: '火箭術', range: 15, damage: 1.5, type: 'falling_multi', count: 3, effect: 'firebolt' },
        '2': { id: 'w2', name: '冰凍術', range: 12, damage: 1.5, type: 'ground_travel', effect: 'ice_spikes' }
    }
};

let currentJob = 'knight';
let selectedSkill = null;
let screenShake = 0;

const STATE = {
    IDLE: 'idle', MOVE: 'move', ATTACK: 'attack', TALK: 'talk', SKILL_APPROACH: 'skill_approach'
};

// --- 1. 資源生成 ---

function createPixelSprite(type) {
    const canvas = document.createElement('canvas');
    canvas.width = 64; canvas.height = 64;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 64, 64);

    if (type === 'player_knight') {
        ctx.fillStyle = '#888'; ctx.fillRect(24, 30, 16, 20);
        ctx.fillStyle = '#fcc'; ctx.fillRect(26, 16, 12, 14);
        ctx.fillStyle = '#eebb00'; ctx.fillRect(24, 14, 16, 6);
        ctx.fillStyle = '#aa0000'; ctx.fillRect(28, 32, 8, 22);
    } else if (type === 'player_archer') {
        ctx.fillStyle = '#228b22'; ctx.fillRect(24, 30, 16, 15);
        ctx.fillStyle = '#fcc'; ctx.fillRect(26, 16, 12, 14);
        ctx.fillStyle = '#8b4513'; ctx.fillRect(24, 14, 16, 6);
        ctx.fillStyle = '#d2b48c'; ctx.fillRect(24, 45, 16, 10);
        ctx.fillStyle = '#8b4513'; ctx.fillRect(20, 35, 4, 20);
    } else if (type === 'player_wizard') {
        ctx.fillStyle = '#4169e1'; ctx.fillRect(20, 30, 24, 25);
        ctx.fillStyle = '#fcc'; ctx.fillRect(26, 18, 12, 12);
        ctx.fillStyle = '#191970'; ctx.beginPath(); ctx.moveTo(20, 18); ctx.lineTo(44, 18); ctx.lineTo(32, 0); ctx.fill();
        ctx.fillStyle = '#8b4513'; ctx.fillRect(45, 25, 3, 30);
    } else if (type === 'dummy') {
        ctx.fillStyle = '#654321'; ctx.fillRect(24, 20, 16, 40);
        ctx.fillStyle = '#8b5a2b'; ctx.fillRect(26, 25, 12, 5); ctx.fillRect(26, 35, 12, 5);
        ctx.fillStyle = '#444'; ctx.fillRect(16, 58, 32, 6);
    } else if (type === 'npc') {
        ctx.fillStyle = '#4a3b2a'; ctx.fillRect(22, 40, 20, 20);
        ctx.fillStyle = '#fff'; ctx.fillRect(22, 25, 20, 15);
        ctx.fillStyle = '#fcc'; ctx.fillRect(26, 12, 12, 13);
        ctx.fillStyle = '#552200'; ctx.fillRect(22, 10, 20, 8);
    } else if (type === 'portal') {
        // 傳送陣 (藍色漩渦)
        ctx.translate(32, 32);
        ctx.strokeStyle = '#00ffff';
        ctx.lineWidth = 3;
        for(let i=1; i<=4; i++) {
            ctx.beginPath();
            ctx.arc(0, 0, i * 6, 0, Math.PI * 2);
            ctx.stroke();
        }
        ctx.fillStyle = 'rgba(0, 255, 255, 0.3)';
        ctx.fill();
    } else if (type === 'spear') {
        ctx.save(); ctx.translate(32, 32); ctx.rotate(Math.PI/4);
        ctx.fillStyle = '#8B4513'; ctx.fillRect(-20, -2, 40, 4);
        ctx.fillStyle = '#C0C0C0'; ctx.beginPath(); ctx.moveTo(20, -2); ctx.lineTo(30, 0); ctx.lineTo(20, 2); ctx.fill();
        ctx.restore();
    } else if (type === 'arrow') {
        ctx.save(); ctx.translate(32, 32); ctx.rotate(Math.PI/4);
        ctx.fillStyle = '#8B4513'; ctx.fillRect(-15, -1, 30, 2);
        ctx.fillStyle = '#fff'; ctx.fillRect(-15, -2, 4, 4); 
        ctx.fillStyle = '#555'; ctx.fillRect(15, -1, 2, 2); 
        ctx.restore();
    } else if (type === 'firebolt') {
        ctx.fillStyle = '#ff4500'; 
        ctx.beginPath(); ctx.moveTo(32, 60); ctx.lineTo(40, 20); ctx.lineTo(32, 0); ctx.lineTo(24, 20); ctx.fill();
        ctx.fillStyle = '#ffff00'; ctx.fillRect(30, 20, 4, 20);
    } else if (type === 'ice_spikes') {
        ctx.fillStyle = '#00bfff';
        ctx.beginPath();
        ctx.moveTo(10, 64); ctx.lineTo(20, 20); ctx.lineTo(30, 64);
        ctx.moveTo(25, 64); ctx.lineTo(40, 10); ctx.lineTo(55, 64);
        ctx.moveTo(50, 64); ctx.lineTo(58, 30); ctx.lineTo(64, 64);
        ctx.fill();
        ctx.strokeStyle = '#fff'; ctx.lineWidth=2; ctx.stroke();
    } else if (type === 'ice_block') {
        ctx.fillStyle = 'rgba(135, 206, 250, 0.6)';
        ctx.fillRect(16, 16, 32, 48);
        ctx.strokeStyle = '#fff'; ctx.strokeRect(16, 16, 32, 48);
    } else if (type === 'shadow') {
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.beginPath(); ctx.ellipse(32, 32, 20, 10, 0, 0, 2 * Math.PI); ctx.fill();
    } else if (type === 'bash_effect') {
        ctx.fillStyle = '#ff0000';
        ctx.beginPath(); ctx.moveTo(32, 10); ctx.lineTo(40, 30); ctx.lineTo(60, 32); ctx.lineTo(40, 40); ctx.lineTo(32, 60); ctx.lineTo(24, 40); ctx.lineTo(4, 32); ctx.lineTo(24, 30); ctx.fill();
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.NearestFilter;
    return texture;
}

function createGroundTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 512;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#6aa84f'; ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = '#5c9444';
    for(let i=0; i<200; i++) {
        ctx.fillRect(Math.random()*512, Math.random()*512, Math.random()*10+5, Math.random()*5+2);
    }
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)'; ctx.lineWidth = 1; ctx.beginPath();
    for(let i=0; i<=512; i+=32) { ctx.moveTo(i, 0); ctx.lineTo(i, 512); ctx.moveTo(0, i); ctx.lineTo(512, i); }
    ctx.stroke();
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping; texture.wrapT = THREE.RepeatWrapping; texture.repeat.set(10, 10);
    return texture;
}

// --- 2. 類別定義 ---

class Entity {
    constructor(data) {
        this.name = data.name;
        this.type = data.type;
        this.position = new THREE.Vector3(data.x, 0, data.z);
        
        // 特殊屬性
        this.targetMap = data.targetMap || null; // 傳送門用
        this.dialogueKey = data.dialogueKey || null; // NPC用

        this.frozen = false;
        this.frozenTimer = 0;
        
        this.mat = new THREE.SpriteMaterial({ map: createPixelSprite(this.type) });
        this.sprite = new THREE.Sprite(this.mat);
        
        // 傳送陣放在地上，其他立起來
        if (this.type === 'portal') {
            this.sprite.position.set(data.x, 0.5, data.z);
            this.sprite.scale.set(10, 10, 1);
            this.sprite.material.rotation = -Math.PI / 2; // ThreeJS Sprite 旋轉是 Z 軸，這裡不適合平躺
            // 改用 Mesh 做平躺的傳送陣
            scene.remove(this.sprite); // 移除剛建的 sprite
            this.sprite = new THREE.Mesh(
                new THREE.PlaneGeometry(10, 10),
                new THREE.MeshBasicMaterial({ map: createPixelSprite('portal'), transparent: true, side: THREE.DoubleSide })
            );
            this.sprite.rotation.x = -Math.PI / 2;
            this.sprite.position.set(data.x, 0.2, data.z);
        } else {
            this.sprite.position.set(data.x, 3, data.z);
            this.sprite.scale.set(6, 6, 1);
            this.sprite.center.set(0.5, 0);
        }
        
        // 冰凍層
        this.iceSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: createPixelSprite('ice_block'), transparent: true }));
        this.iceSprite.scale.set(7, 7, 1);
        this.iceSprite.position.set(0, 3, 0);
        this.iceSprite.center.set(0.5, 0);
        this.iceSprite.visible = false;
        if (this.type !== 'portal') scene.add(this.iceSprite);

        // 陰影
        if (this.type !== 'portal') {
            const shadowGeo = new THREE.PlaneGeometry(3, 3);
            const shadowMeshMat = new THREE.MeshBasicMaterial({ map: createPixelSprite('shadow'), transparent: true, depthWrite: false });
            this.shadowMesh = new THREE.Mesh(shadowGeo, shadowMeshMat);
            this.shadowMesh.rotation.x = -Math.PI / 2;
            this.shadowMesh.position.set(data.x, 0.05, data.z);
            scene.add(this.shadowMesh);
        }

        scene.add(this.sprite);
        
        // 碰撞體
        this.collider = new THREE.Mesh(new THREE.BoxGeometry(3, 6, 3), new THREE.MeshBasicMaterial({ visible: false }));
        this.collider.position.set(data.x, 3, data.z);
        this.collider.userData = { parent: this };
        scene.add(this.collider);

        // UI 名稱
        this.uiElement = document.createElement('div');
        this.uiElement.className = `name-tag ${this.type === 'dummy' ? 'enemy' : (this.type === 'npc' ? 'npc' : (this.type === 'portal' ? 'portal' : ''))}`;
        this.uiElement.innerText = this.name;
        document.getElementById('ui-container').appendChild(this.uiElement);

        this.animTime = 0;
        this.isMoving = false;
    }

    update(dt) {
        // 傳送陣旋轉動畫
        if (this.type === 'portal') {
            this.sprite.rotation.z -= dt * 2; // Mesh 平躺後旋轉 Z 軸 = 原地旋轉
            this.updateUIPosition();
            return;
        }

        if (this.frozen) {
            this.frozenTimer -= dt;
            this.sprite.material.color.setHex(0x88ccff);
            this.iceSprite.visible = true;
            this.iceSprite.position.copy(this.position);
            this.iceSprite.position.y = 3;
            if (this.frozenTimer <= 0) {
                this.frozen = false;
                this.sprite.material.color.setHex(0xffffff);
                this.iceSprite.visible = false;
                showDamage(this, "解凍", null, true);
            }
            this.updateUIPosition();
            return;
        } else {
            if (this.iceSprite.visible) this.iceSprite.visible = false;
        }

        this.animTime += dt * 5;
        const bob = this.isMoving ? Math.sin(this.animTime) * 0.2 : Math.sin(this.animTime * 0.5) * 0.05;
        this.sprite.position.y = 3 + bob;
        this.updateUIPosition();
    }

    updateUIPosition() {
        const tempV = this.position.clone().add(new THREE.Vector3(0, this.type === 'portal' ? 2 : 7, 0));
        tempV.project(camera);
        const x = (tempV.x * .5 + .5) * window.innerWidth;
        const y = (tempV.y * -.5 + .5) * window.innerHeight;
        this.uiElement.style.left = `${x}px`;
        this.uiElement.style.top = `${y}px`;
        this.uiElement.style.zIndex = this.position.z > player.position.z ? 100 : 50;
    }

    freeze(duration) {
        if (this.type === 'dummy') {
            this.frozen = true;
            this.frozenTimer = duration;
        }
    }
    
    destroy() {
        scene.remove(this.sprite);
        if(this.shadowMesh) scene.remove(this.shadowMesh);
        scene.remove(this.collider);
        if(this.iceSprite) scene.remove(this.iceSprite);
        if(this.uiElement) this.uiElement.remove();
    }
}

class Player extends Entity {
    constructor() {
        super({ name: '初心者', type: 'player_knight', x: 0, z: 0 });
        this.changeJob('knight');
        this.targetPos = new THREE.Vector3(0, 0, 0);
        this.state = STATE.IDLE;
        this.targetEntity = null;
        this.attackCooldown = 0;
        this.pendingSkill = null;
    }

    changeJob(jobId) {
        currentJob = jobId;
        const config = JOBS[jobId];
        this.jobConfig = config;
        this.sprite.material.map = createPixelSprite(config.sprite);
        this.name = config.name;
        this.uiElement.innerText = config.name;
        document.getElementById('current-job-name').innerText = config.name;
        updateSkillBar();
        cancelSkillSelection();
    }

    moveTo(vec) {
        this.targetPos.copy(vec);
        this.state = STATE.MOVE;
        this.targetEntity = null;
        this.pendingSkill = null;
        showClickMarker(vec);
    }

    setTarget(entity) {
        this.targetEntity = entity;
        this.targetPos.copy(entity.position);
        this.state = STATE.MOVE;
        this.pendingSkill = null;
        showClickMarker(entity.position, true);
    }

    useSkillOn(skill, entity) {
        this.targetEntity = entity;
        this.targetPos.copy(entity.position);
        this.pendingSkill = skill;
        this.state = STATE.SKILL_APPROACH;
        showClickMarker(entity.position, true);
        cancelSkillSelection(); 
    }

    update(dt) {
        // 不呼叫 super.update 以免重複 UI 更新 (Player 繼承 Entity 但邏輯較複雜)
        if(this.attackCooldown > 0) this.attackCooldown -= dt;

        // 傳送陣檢測
        if (this.state === STATE.MOVE) {
            entities.forEach(ent => {
                if (ent.type === 'portal') {
                    if (this.position.distanceTo(ent.position) < 2.0) {
                        switchMap(ent.targetMap);
                    }
                }
            });
        }

        if (this.state === STATE.MOVE || this.state === STATE.SKILL_APPROACH) {
            this.isMoving = true;
            
            let range = 0.2;
            
            if (this.state === STATE.MOVE && this.targetEntity) {
                if (this.targetEntity.type === 'dummy') range = this.jobConfig.range;
                else if (this.targetEntity.type === 'npc') range = 6;
                else if (this.targetEntity.type === 'portal') range = 1; // 走進傳送陣
            } else if (this.state === STATE.SKILL_APPROACH && this.targetEntity && this.pendingSkill) {
                range = this.pendingSkill.range;
            }

            const dist = this.position.distanceTo(this.targetPos);

            if (dist <= range) {
                this.isMoving = false;
                if (this.state === STATE.SKILL_APPROACH && this.pendingSkill) {
                    this.performSkill();
                } else if (this.targetEntity && this.targetEntity.type === 'dummy') {
                    this.state = STATE.ATTACK;
                } else if (this.targetEntity && this.targetEntity.type === 'npc') {
                    this.state = STATE.TALK;
                    startDialogue(this.targetEntity);
                } else {
                    this.state = STATE.IDLE;
                    hideClickMarker();
                }
            } else {
                const direction = new THREE.Vector3().subVectors(this.targetPos, this.position).normalize();
                this.position.add(direction.multiplyScalar(this.jobConfig.speed * dt));
                if (direction.x < 0) this.sprite.material.rotation = 0;
                this.sprite.scale.x = direction.x > 0 ? -6 : 6; 
                if (this.targetEntity && this.targetEntity.type !== 'portal') {
                    // 傳送陣位置固定，不需要更新 targetPos
                    this.targetPos.copy(this.targetEntity.position);
                }
            }
        } else if (this.state === STATE.ATTACK) {
            this.isMoving = false;
            if (this.targetEntity && this.targetEntity.type === 'dummy') {
                const dir = this.targetEntity.position.x - this.position.x;
                this.sprite.scale.x = dir > 0 ? -6 : 6;

                if (this.attackCooldown <= 0) {
                    this.performNormalAttack();
                    this.attackCooldown = currentJob === 'archer' ? 1.0 : 0.8;
                }
            } else {
                this.state = STATE.IDLE;
            }
        } else if (this.state === STATE.TALK) {
            this.isMoving = false;
            const dir = this.targetEntity.position.x - this.position.x;
            this.sprite.scale.x = dir > 0 ? -6 : 6;
        }

        this.syncMesh();
        
        let shakeX = 0, shakeY = 0;
        if (screenShake > 0) {
            shakeX = (Math.random() - 0.5) * screenShake;
            shakeY = (Math.random() - 0.5) * screenShake;
            screenShake *= 0.9;
            if (screenShake < 0.1) screenShake = 0;
        }
        
        camera.position.x = this.position.x + shakeX;
        camera.position.y = 40 + shakeY;
        camera.position.z = this.position.z + 40;
        camera.lookAt(this.position.x, 0, this.position.z);
        
        // 動畫
        this.animTime += dt * 5;
        const bob = this.isMoving ? Math.sin(this.animTime) * 0.2 : Math.sin(this.animTime * 0.5) * 0.05;
        this.sprite.position.y = 3 + bob;
        this.updateUIPosition();
    }
    
    syncMesh() {
        this.sprite.position.x = this.position.x;
        this.sprite.position.z = this.position.z;
        this.shadowMesh.position.x = this.position.x;
        this.shadowMesh.position.z = this.position.z;
        this.collider.position.x = this.position.x;
        this.collider.position.z = this.position.z;
    }

    performNormalAttack() {
        if (currentJob === 'archer') {
            this.playAttackAnim();
            createProjectile(this.position, this.targetEntity, 1.0, 'arrow');
        } else {
            this.playAttackAnim();
            const dmg = Math.floor(Math.random() * 50) + 100;
            showDamage(this.targetEntity, dmg, null); 
            if (currentJob === 'wizard') screenShake = 0.5; 
        }
    }
    
    performSkill() {
        if (!this.targetEntity || !this.pendingSkill) return;
        const skill = this.pendingSkill;
        const target = this.targetEntity;
        
        this.playAttackAnim();
        
        const dir = target.position.x - this.position.x;
        this.sprite.scale.x = dir > 0 ? -6 : 6;

        const comboId = Date.now() + Math.random();

        if (skill.type === 'melee') {
            screenShake = 2.0;
            createVisualEffect(skill.effect, target.position);
            const dmg = Math.floor((Math.random() * 50 + 100) * skill.damage);
            showDamage(target, dmg, comboId);

        } else if (skill.type === 'projectile') {
            createProjectile(this.position, target, skill.damage, skill.projType, comboId);

        } else if (skill.type === 'multi_proj') {
            createProjectile(this.position, target, skill.damage, skill.projType, comboId);
            setTimeout(() => {
                 createProjectile(this.position, target, skill.damage, skill.projType, comboId);
            }, 150); 

        } else if (skill.type === 'arrow_shower') {
            for(let i=0; i<9; i++) {
                 const isLogicArrow = (i === 0);
                 const offset = new THREE.Vector3((Math.random()-0.5)*3, 0, (Math.random()-0.5)*3);
                 const pType = isLogicArrow ? 'arrow_shower_logic' : 'arrow_shower_visual';
                 createProjectile(
                     this.position.clone().add(offset), 
                     target, 
                     skill.damage, 
                     skill.projType, 
                     null, 
                     pType 
                 );
            }

        } else if (skill.type === 'falling_multi') {
            for(let i=0; i<3; i++) {
                setTimeout(() => {
                    if (target) createFallingProjectile(target, skill.damage, skill.effect, comboId);
                }, i * 250);
            }

        } else if (skill.type === 'ground_travel') {
            createGroundProjectile(this.position, target, skill.damage, skill.effect, comboId);
        }

        this.state = STATE.IDLE;
        this.pendingSkill = null;
    }

    playAttackAnim() {
        const offset = (this.targetEntity && this.targetEntity.position.x > this.position.x ? 2 : -2);
        this.sprite.position.x += offset;
        setTimeout(() => { this.sprite.position.x = this.position.x; }, 100);
    }
}

// --- 3. 地圖與系統功能 ---

function init() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x87CEEB);
    scene.fog = new THREE.Fog(0x87CEEB, 40, 120);

    camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.set(0, 40, 40); 
    camera.lookAt(0, 0, 0);

    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    document.body.appendChild(renderer.domElement);

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
    scene.add(ambientLight);
    const dirLight = new THREE.DirectionalLight(0xffffff, 0.6);
    dirLight.position.set(50, 100, 50);
    scene.add(dirLight);

    const groundGeo = new THREE.PlaneGeometry(SCENE_WIDTH, SCENE_HEIGHT);
    const groundMat = new THREE.MeshStandardMaterial({ map: createGroundTexture(), roughness: 0.8 });
    groundPlane = new THREE.Mesh(groundGeo, groundMat);
    groundPlane.rotation.x = -Math.PI / 2;
    groundPlane.receiveShadow = true;
    scene.add(groundPlane);

    player = new Player(); // 玩家實體初始化，不放入 entities 陣列
    
    // 載入初始地圖
    switchMap('prontera');

    const markerGeo = new THREE.RingGeometry(0.5, 0.8, 4);
    const markerMat = new THREE.MeshBasicMaterial({ color: 0x00ff00, transparent: true, opacity: 0.8, side: THREE.DoubleSide });
    clickMarker = new THREE.Mesh(markerGeo, markerMat);
    clickMarker.rotation.x = -Math.PI / 2;
    clickMarker.visible = false;
    scene.add(clickMarker);

    raycaster = new THREE.Raycaster();
    mouse = new THREE.Vector2();
    
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('resize', onWindowResize);
    window.addEventListener('keydown', onKeyDown);

    clock = new THREE.Clock();
    document.getElementById('loading').style.display = 'none';
    animate();
}

function switchMap(mapId) {
    const mapData = MAPS[mapId];
    if (!mapData) return;
    
    // 清除舊實體
    entities.forEach(e => e.destroy());
    entities = [];
    projectiles.forEach(p => scene.remove(p.mesh));
    projectiles = [];
    
    // 載入新實體
    mapData.entities.forEach(data => {
        entities.push(new Entity(data));
    });
    
    // 重置玩家位置
    player.position.set(mapData.spawn.x, 0, mapData.spawn.z);
    player.targetPos.copy(player.position);
    player.state = STATE.IDLE;
    player.syncMesh();
    
    currentMapId = mapId;
    
    // UI 提示
    const nameDiv = document.getElementById('map-name');
    nameDiv.innerText = mapData.name;
    // 重置動畫
    nameDiv.style.animation = 'none';
    nameDiv.offsetHeight; /* trigger reflow */
    nameDiv.style.animation = 'mapNameFade 3s forwards';
}

// --- 對話邏輯 ---
let currentDialogueIndex = 0;
const NPC_DIALOGUES = {
    'guide_intro': [
        "你好啊，冒險者！",
        "我是普隆德拉的導遊。",
        "如果你想測試技能，我可以送你到戰鬥訓練場。",
        "那裡有更多的木頭人可以打，",
        "而且有一個傳送陣可以隨時回來。",
        "要出發了嗎？",
        { action: 'teleport', target: 'battleground' }
    ]
};

function startDialogue(npc) {
    const box = document.getElementById('dialogue-box');
    const name = document.getElementById('dialogue-name');
    const text = document.getElementById('dialogue-text');
    const btn = document.getElementById('dialogue-next');
    
    name.innerText = npc.name;
    currentDialogueIndex = 0;
    
    const dialogues = NPC_DIALOGUES[npc.dialogueKey] || ["..."];
    
    const updateText = () => {
        const content = dialogues[currentDialogueIndex];
        if (typeof content === 'string') {
            text.innerText = content;
            btn.innerText = "下一步 ▼";
            btn.onclick = (e) => {
                e.stopPropagation();
                currentDialogueIndex++;
                if (currentDialogueIndex < dialogues.length) {
                    updateText();
                } else {
                    box.style.display = 'none';
                    player.state = STATE.IDLE;
                }
            };
        } else if (typeof content === 'object' && content.action === 'teleport') {
            // 傳送選項
            text.innerText = "準備好傳送了嗎？";
            btn.innerText = "出發！ (傳送)";
            btn.onclick = (e) => {
                e.stopPropagation();
                box.style.display = 'none';
                switchMap(content.target);
            };
        }
    };
    
    updateText();
    box.style.display = 'flex';
    cancelSkillSelection();
}

function onKeyDown(event) {
    const key = event.key.toUpperCase();
    if (key === 'K') player.changeJob('knight');
    if (key === 'A') player.changeJob('archer');
    if (key === 'W') player.changeJob('wizard');
    if (key === '1') selectSkill('1');
    if (key === '2') selectSkill('2');
}

function updateSkillBar() {
    const skills = SKILLS[currentJob];
    document.getElementById('label-1').innerText = skills['1'].name;
    document.getElementById('label-2').innerText = skills['2'].name;
}

function selectSkill(slotKey) {
    if (player.state === STATE.TALK) return;
    const skills = SKILLS[currentJob];
    const skill = skills[slotKey];

    if (selectedSkill && selectedSkill.id === skill.id) {
        cancelSkillSelection();
        return;
    }

    selectedSkill = skill;
    document.querySelectorAll('.skill-slot').forEach(el => el.classList.remove('active'));
    document.getElementById(`slot-${slotKey}`).classList.add('active');
    
    const indicator = document.getElementById('skill-indicator');
    const color = skill.type.includes('magic') || skill.type.includes('falling') || skill.type.includes('ground') ? '#00ffff' : (skill.type === 'melee' ? '#ff8888' : '#ffff88');
    indicator.innerHTML = `準備使用: <span style="color:${color}">${skill.name}</span>`;
    indicator.style.display = 'block';
    document.body.classList.add('targeting');
}

function cancelSkillSelection() {
    selectedSkill = null;
    document.querySelectorAll('.skill-slot').forEach(el => el.classList.remove('active'));
    document.getElementById('skill-indicator').style.display = 'none';
    document.body.classList.remove('targeting');
}

function onPointerDown(event) {
    if (event.target.closest('#dialogue-box')) return;
    if (document.getElementById('dialogue-box').style.display === 'flex') return;

    mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;

    raycaster.setFromCamera(mouse, camera);

    // 只檢測非玩家實體
    const colliders = entities.map(e => e.collider);
    const intersects = raycaster.intersectObjects(colliders);

    if (intersects.length > 0) {
        const target = intersects[0].object.userData.parent;
        if (selectedSkill) {
            if (target.type === 'dummy') player.useSkillOn(selectedSkill, target);
            else cancelSkillSelection();
            return;
        }
        player.setTarget(target);
        return;
    }

    const groundIntersects = raycaster.intersectObject(groundPlane);
    if (groundIntersects.length > 0) {
        if (selectedSkill) cancelSkillSelection();
        else player.moveTo(groundIntersects[0].point);
    }
}

function showClickMarker(pos, isEnemy = false) {
    clickMarker.position.copy(pos);
    clickMarker.position.y = 0.2;
    clickMarker.material.color.setHex(isEnemy ? 0xff0000 : 0x00ff00);
    clickMarker.visible = true;
    clickMarker.scale.set(2, 2, 2);
}
function hideClickMarker() { clickMarker.visible = false; }

// --- 傷害顯示系統 ---
function showDamage(entity, amount, comboId = null, isWhite = false) {
    const container = document.getElementById('ui-container');
    let div = null;

    if (comboId) div = document.getElementById(`dmg-${comboId}`);

    if (div) {
        const currentVal = parseInt(div.innerText);
        div.innerText = currentVal + amount;
        div.classList.add('combo'); 
        div.style.animation = 'none';
        div.offsetHeight; 
        div.style.animation = 'popScale 0.2s ease-out';
        
        const entry = floatingTexts.find(ft => ft.element === div);
        if(entry) {
            entry.startTime = clock.getElapsedTime(); 
            entry.isCombo = true;
        }
    } else {
        div = document.createElement('div');
        div.className = 'damage-number';
        if (comboId) div.id = `dmg-${comboId}`;
        if (isWhite) div.style.color = 'white';
        div.innerText = amount;
        container.appendChild(div);

        floatingTexts.push({
            element: div,
            entity: entity, 
            startTime: clock.getElapsedTime(),
            duration: comboId ? 2.0 : 1.0,
            isCombo: !!comboId,
            randomOffset: comboId ? new THREE.Vector2(0,0) : new THREE.Vector2((Math.random()-0.5)*40, (Math.random()-0.5)*20)
        });
    }
}

function createVisualEffect(type, position) {
    const mat = new THREE.SpriteMaterial({ map: createPixelSprite(type === 'bash' ? 'bash_effect' : type), transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    sprite.position.copy(position);
    sprite.position.y += 4;
    sprite.scale.set(10, 10, 1);
    scene.add(sprite);
    
    let life = 0;
    const anim = () => {
        life += 0.1;
        sprite.scale.multiplyScalar(1.1);
        sprite.material.opacity = 1 - life;
        if (life < 1) requestAnimationFrame(anim);
        else scene.remove(sprite);
    };
    anim();
}

function createProjectile(startPos, targetEntity, damageMult, type, comboId = null, specialType = null) {
    const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(5, 1),
        new THREE.MeshBasicMaterial({ map: createPixelSprite(type), transparent: true, side: THREE.DoubleSide })
    );
    const start = startPos.clone(); start.y += 3;
    mesh.position.copy(start);
    mesh.rotation.x = -Math.PI / 2;
    scene.add(mesh);
    
    projectiles.push({
        mesh: mesh, startPos: start, target: targetEntity,
        duration: 0.35, elapsed: 0, damageMult: damageMult, type: type, active: true, 
        comboId: comboId,
        specialType: specialType 
    });
}

function createFallingProjectile(targetEntity, damageMult, type, comboId = null) {
     const startPos = targetEntity.position.clone();
     startPos.y = 30; 
     
     const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(3, 10),
        new THREE.MeshBasicMaterial({ map: createPixelSprite(type), transparent: true, side: THREE.DoubleSide })
     );
     mesh.position.copy(startPos);
     scene.add(mesh);
     
     projectiles.push({
         mesh: mesh, startPos: startPos, target: targetEntity,
         duration: 0.5, elapsed: 0, damageMult: damageMult, type: 'falling', active: true, comboId: comboId
     });
}

function createGroundProjectile(startPos, targetEntity, damageMult, type, comboId = null) {
     const start = startPos.clone();
     start.y = 1;
     
     const mesh = new THREE.Sprite(new THREE.SpriteMaterial({ map: createPixelSprite(type), transparent: true }));
     mesh.scale.set(3, 3, 1); 
     mesh.center.set(0.5, 0);
     mesh.position.copy(start);
     scene.add(mesh);
     
     projectiles.push({
         mesh: mesh, startPos: start, target: targetEntity,
         duration: 0.3, elapsed: 0, damageMult: damageMult, type: 'ground', active: true, comboId: comboId 
     });
}

function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}

function animate() {
    requestAnimationFrame(animate);
    deltaTime = clock.getDelta();
    const currentTime = clock.getElapsedTime();

    // 玩家獨立更新
    player.update(deltaTime);
    // 其他實體更新
    entities.forEach(e => e.update(deltaTime));

    if (clickMarker.visible) {
        clickMarker.rotation.z += deltaTime * 2;
        if(clickMarker.scale.x > 1) { clickMarker.scale.x -= deltaTime * 5; clickMarker.scale.y -= deltaTime * 5; }
    }
    
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
        const ft = floatingTexts[i];
        if (currentTime - ft.startTime > ft.duration) {
            if(ft.element.parentNode) ft.element.parentNode.removeChild(ft.element);
            floatingTexts.splice(i, 1);
            continue;
        }

        const headPos = ft.entity.position.clone().add(new THREE.Vector3(0, 5, 0));
        headPos.project(camera);

        const x = (headPos.x * .5 + .5) * window.innerWidth;
        const y = (headPos.y * -.5 + .5) * window.innerHeight;

        ft.element.style.left = `${x + ft.randomOffset.x}px`;
        ft.element.style.top = `${y + ft.randomOffset.y}px`;
    }

    for (let i = projectiles.length - 1; i >= 0; i--) {
        const p = projectiles[i];
        if (!p.active) continue;
        
        p.elapsed += deltaTime;
        const progress = p.elapsed / p.duration;

        if (p.type === 'falling') {
            const targetY = 3;
            const currentY = p.startPos.y - (p.startPos.y - targetY) * progress;
            p.mesh.position.y = currentY;
            p.mesh.position.x = p.target.position.x; 
            p.mesh.position.z = p.target.position.z;

            if (progress >= 1.0) {
                const dmg = Math.floor((Math.random() * 50 + 100) * p.damageMult);
                showDamage(p.target, dmg, p.comboId, false); 
                screenShake = 1.0;
                scene.remove(p.mesh);
                projectiles.splice(i, 1);
            }

        } else if (p.type === 'ground') {
            const targetPos = p.target.position.clone(); targetPos.y = 1;
            if (progress >= 1.0) {
                 const dmg = Math.floor((Math.random() * 50 + 100) * p.damageMult);
                 showDamage(p.target, dmg, p.comboId, false); 
                 if (Math.random() < 0.7) p.target.freeze(3.0);
                 scene.remove(p.mesh);
                 projectiles.splice(i, 1);
            } else {
                const newPos = new THREE.Vector3().lerpVectors(p.startPos, targetPos, progress);
                p.mesh.position.copy(newPos);
            }

        } else {
            const targetPos = p.target.position.clone(); targetPos.y = 3;
            if (progress >= 1.0) {
                if (p.specialType === 'arrow_shower_visual') {
                } else if (p.specialType === 'arrow_shower_logic') {
                    const aoeRadius = 6; 
                    entities.forEach(ent => {
                        if (ent.type === 'dummy') {
                            const dist = ent.position.distanceTo(p.target.position);
                            if (dist <= aoeRadius) {
                                const dmg = Math.floor((Math.random() * 50 + 100) * p.damageMult);
                                showDamage(ent, dmg, null); 
                                createVisualEffect('bash', ent.position);
                            }
                        }
                    });
                    createVisualEffect('bash', p.target.position);
                } else {
                    const dmg = Math.floor((Math.random() * 50 + 100) * p.damageMult);
                    showDamage(p.target, dmg, p.comboId);
                    createVisualEffect('bash', p.target.position);
                }
                scene.remove(p.mesh);
                projectiles.splice(i, 1);
            } else {
                const newPos = new THREE.Vector3().lerpVectors(p.startPos, targetPos, progress);
                p.mesh.position.copy(newPos);
                p.mesh.lookAt(targetPos.x, 3, targetPos.z);
                p.mesh.rotateY(-Math.PI / 2);
            }
        }
    }
    renderer.render(scene, camera);
}

init();
