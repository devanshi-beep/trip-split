import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import {
  clearTestDatabase,
  setupTestDatabase,
  teardownTestDatabase,
} from './setup.js';

const app = createApp();

async function registerAgent({ name, email, upiId }) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/register').send({
    name,
    email,
    upiId,
    password: 'password123',
  });
  return { agent, user: res.body.data.user };
}

describe('Role-Based Permissions, Member Management & Secure Invitation Links', () => {
  let owner;
  let member;
  let outsider;
  let tripId;
  let inviteToken;

  beforeAll(async () => {
    await setupTestDatabase();
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  beforeEach(async () => {
    await clearTestDatabase();
    owner = await registerAgent({
      name: 'Aarav Owner',
      email: 'owner@ts.in',
      upiId: 'owner@okicici',
    });
    member = await registerAgent({
      name: 'Diya Member',
      email: 'member@ts.in',
      upiId: 'member@oksbi',
    });
    outsider = await registerAgent({
      name: 'Kabir Outsider',
      email: 'outsider@ts.in',
      upiId: 'outsider@okaxis',
    });

    const tripRes = await owner.agent.post('/api/trips').send({
      title: 'Ladakh Expedition',
      location: 'Leh',
      memberEmails: ['member@ts.in'],
    });
    tripId = tripRes.body.data.trip._id;
    inviteToken = tripRes.body.data.inviteToken;
  });

  it('enforces owner-only permissions on edit, delete, member add/remove, and invite rotation', async () => {
    // Member CAN view trip details
    const memberRead = await member.agent.get(`/api/trips/${tripId}`);
    expect(memberRead.status).toBe(200);
    expect(memberRead.body.data.currentUserRole).toBe('member');

    // Outsider CANNOT view trip details
    const outsiderRead = await outsider.agent.get(`/api/trips/${tripId}`);
    expect(outsiderRead.status).toBe(403);

    // Member CANNOT edit or delete trip or regenerate invite link
    const memberEdit = await member.agent
      .patch(`/api/trips/${tripId}`)
      .send({ title: 'Hijacked Title' });
    expect(memberEdit.status).toBe(403);

    const memberDelete = await member.agent.delete(`/api/trips/${tripId}`);
    expect(memberDelete.status).toBe(403);

    const memberInvite = await member.agent
      .post(`/api/trips/${tripId}/invite`)
      .send({ regenerate: true });
    expect(memberInvite.status).toBe(403);

    // Owner CAN edit trip
    const ownerEdit = await owner.agent
      .patch(`/api/trips/${tripId}`)
      .send({ title: 'Ladakh & Nubra Valley' });
    expect(ownerEdit.status).toBe(200);
    expect(ownerEdit.body.data.title).toBe('Ladakh & Nubra Valley');
  });

  it('allows owner to add/remove members and allows member to leave', async () => {
    // Owner adds outsider by email
    const addRes = await owner.agent
      .post(`/api/trips/${tripId}/members`)
      .send({ email: 'outsider@ts.in' });
    expect(addRes.status).toBe(201);

    // Member cannot remove another member
    const forbiddenRemove = await member.agent.delete(
      `/api/trips/${tripId}/members/${outsider.user._id}`
    );
    expect(forbiddenRemove.status).toBe(403);

    // Organizer cannot be removed
    const removeOwner = await owner.agent.delete(
      `/api/trips/${tripId}/members/${owner.user._id}`
    );
    expect(removeOwner.status).toBe(400);

    // Member CAN remove themselves (leave trip)
    const selfLeave = await member.agent.delete(
      `/api/trips/${tripId}/members/${member.user._id}`
    );
    expect(selfLeave.status).toBe(200);

    // Former member can no longer access trip
    const readAfterLeave = await member.agent.get(`/api/trips/${tripId}`);
    expect(readAfterLeave.status).toBe(403);
  });

  it('validates, previews, joins, rotates, and disables secure invitation links', async () => {
    // Tampered token rejected
    const badToken = await request(app).get('/api/invites/forged-token-123');
    expect(badToken.status).toBe(400);

    // Valid token preview works publicly with safe metadata
    const previewRes = await request(app).get(`/api/invites/${inviteToken}`);
    expect(previewRes.status).toBe(200);
    expect(previewRes.body.data.trip.title).toBe('Ladakh Expedition');
    expect(previewRes.body.data.trip.organizerName).toBe('Aarav Owner');

    // Unauthenticated join is rejected
    const unauthJoin = await request(app).post(`/api/invites/${inviteToken}/join`);
    expect(unauthJoin.status).toBe(401);

    // Authenticated outsider joins via link
    const joinRes = await outsider.agent.post(`/api/invites/${inviteToken}/join`);
    expect(joinRes.status).toBe(201);
    expect(joinRes.body.data.alreadyMember).toBe(false);

    // Outsider can now read the trip
    const readRes = await outsider.agent.get(`/api/trips/${tripId}`);
    expect(readRes.status).toBe(200);

    // Owner rotates invite link -> old token invalidated
    const rotateRes = await owner.agent
      .post(`/api/trips/${tripId}/invite`)
      .send({ regenerate: true });
    expect(rotateRes.status).toBe(200);
    const newToken = rotateRes.body.data.inviteToken;
    expect(newToken).not.toBe(inviteToken);

    const oldPreview = await request(app).get(`/api/invites/${inviteToken}`);
    expect(oldPreview.status).toBe(410);

    const newPreview = await request(app).get(`/api/invites/${newToken}`);
    expect(newPreview.status).toBe(200);

    // Owner disables invites
    await owner.agent
      .post(`/api/trips/${tripId}/invite`)
      .send({ inviteEnabled: false });
    const disabledPreview = await request(app).get(`/api/invites/${newToken}`);
    expect(disabledPreview.status).toBe(403);
  });
});
